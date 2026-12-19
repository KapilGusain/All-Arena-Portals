"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.slotRouter = void 0;
const express_1 = require("express");
const db_1 = __importDefault(require("@turf/db"));
const validation_1 = require("@turf/validation");
const cache_1 = require("@turf/cache");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
exports.slotRouter = (0, express_1.Router)();
function verifyOwner(req) {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    if (!token)
        return null;
    const secret = process.env.OWNER_JWT_SECRET || process.env.JWT_SECRET;
    if (!secret)
        return null;
    try {
        const payload = jsonwebtoken_1.default.verify(token, secret);
        return payload?.ownerId || null;
    }
    catch {
        return null;
    }
}
// GET /api/slots?turfId=&date= (Public availability)
exports.slotRouter.get('/', async (req, res, next) => {
    try {
        const { turfId, date } = req.query;
        if (!turfId || !date || typeof turfId !== 'string' || typeof date !== 'string' || !(0, validation_1.isValidDateStr)(date)) {
            res.status(400).json({ success: false, error: 'Valid turfId and date (YYYY-MM-DD) query parameters are required' });
            return;
        }
        const cacheKey = cache_1.cacheKeys.slots(turfId, date);
        let slotData = await (0, cache_1.cacheGet)(cacheKey);
        if (!slotData) {
            const [booked, blocked] = await Promise.all([
                db_1.default.bookedSlot.findMany({
                    where: { turfId, date },
                    select: { hour: true },
                }),
                db_1.default.blockedSlot.findMany({
                    where: { turfId, date },
                    select: { hour: true },
                }),
            ]);
            slotData = {
                bookedHours: booked.map((b) => b.hour),
                blockedHours: blocked.map((b) => b.hour),
            };
            await (0, cache_1.cacheSet)(cacheKey, slotData, cache_1.CACHE_TTL.SLOTS);
        }
        const { bookedHours, blockedHours } = slotData;
        res.json({
            success: true,
            bookedHours,
            blockedHours,
            allUnavailable: [...new Set([...bookedHours, ...blockedHours])],
        });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/slots/block — owner block slot (AUTHENTICATED & VALIDATED)
exports.slotRouter.post('/block', async (req, res, next) => {
    try {
        const ownerId = verifyOwner(req);
        if (!ownerId) {
            res.status(401).json({ success: false, error: 'Unauthorized: Owner authentication required' });
            return;
        }
        const { turfId, date, hour, courtNumber: rawCourt, reason } = req.body;
        const courtNumber = rawCourt !== undefined && rawCourt !== null ? Number(rawCourt) : 1;
        const turf = await db_1.default.turf.findFirst({ where: { id: turfId, ownerId } });
        if (!turf) {
            res.status(403).json({ success: false, error: 'Forbidden: You do not own this turf' });
            return;
        }
        const validation = (0, validation_1.validateSlotBlockInput)({
            turfId,
            date,
            hour,
            courtNumber,
            courtCount: turf.courtCount ?? 1,
            openHour: turf.openHour,
            closeHour: turf.closeHour,
        });
        if (!validation.valid) {
            res.status(400).json({ success: false, error: validation.error });
            return;
        }
        const hourNum = Number(hour);
        const cleanReason = typeof reason === 'string' ? reason.slice(0, 200).trim() : null;
        const slot = await db_1.default.blockedSlot.upsert({
            where: { turfId_courtNumber_date_hour: { turfId, courtNumber, date, hour: hourNum } },
            create: { turfId, courtNumber, date, hour: hourNum, reason: cleanReason },
            update: { reason: cleanReason },
        });
        await (0, cache_1.invalidateSlotCache)(turfId, date);
        res.json({ success: true, slot });
    }
    catch (err) {
        next(err);
    }
});
// DELETE /api/slots/unblock — owner unblock slot (AUTHENTICATED & VALIDATED)
exports.slotRouter.delete('/unblock', async (req, res, next) => {
    try {
        const ownerId = verifyOwner(req);
        if (!ownerId) {
            res.status(401).json({ success: false, error: 'Unauthorized: Owner authentication required' });
            return;
        }
        const { turfId, date, hour, courtNumber: rawCourt } = req.body;
        const courtNumber = rawCourt !== undefined && rawCourt !== null ? Number(rawCourt) : 1;
        if (!turfId || !date || !(0, validation_1.isValidDateStr)(date)) {
            res.status(400).json({ success: false, error: 'Valid turfId and date (YYYY-MM-DD) are required' });
            return;
        }
        const turf = await db_1.default.turf.findFirst({ where: { id: turfId, ownerId } });
        if (!turf) {
            res.status(403).json({ success: false, error: 'Forbidden: You do not own this turf' });
            return;
        }
        if (hour === null || hour === undefined) {
            await db_1.default.blockedSlot.deleteMany({ where: { turfId, courtNumber, date } });
        }
        else {
            const hourNum = Number(hour);
            if (!Number.isInteger(hourNum) || hourNum < 0 || hourNum > 23) {
                res.status(400).json({ success: false, error: 'Valid hour (0-23) is required' });
                return;
            }
            if (hourNum < turf.openHour || hourNum >= turf.closeHour) {
                res.status(400).json({
                    success: false,
                    error: `Slot hour (${hourNum}:00) is outside operating hours (${turf.openHour}:00 - ${turf.closeHour}:00)`,
                });
                return;
            }
            await db_1.default.blockedSlot.deleteMany({ where: { turfId, courtNumber, date, hour: hourNum } });
        }
        await (0, cache_1.invalidateSlotCache)(turfId, date);
        res.json({ success: true, message: 'Slot unblocked successfully' });
    }
    catch (err) {
        next(err);
    }
});
