"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.slotRouter = void 0;
const express_1 = require("express");
const db_1 = __importDefault(require("@turf/db"));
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
        if (!turfId || !date || typeof turfId !== 'string' || typeof date !== 'string') {
            res.status(400).json({ success: false, error: 'turfId and date query parameters are required' });
            return;
        }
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
        const bookedHours = booked.map((b) => b.hour);
        const blockedHours = blocked.map((b) => b.hour);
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
// POST /api/slots/block — owner block slot (AUTHENTICATED)
exports.slotRouter.post('/block', async (req, res, next) => {
    try {
        const ownerId = verifyOwner(req);
        if (!ownerId) {
            res.status(401).json({ success: false, error: 'Unauthorized: Owner authentication required' });
            return;
        }
        const { turfId, date, hour, reason } = req.body;
        if (!turfId || !date || hour === undefined) {
            res.status(400).json({ success: false, error: 'turfId, date, and hour are required' });
            return;
        }
        const turf = await db_1.default.turf.findFirst({ where: { id: turfId, ownerId } });
        if (!turf) {
            res.status(403).json({ success: false, error: 'Forbidden: You do not own this turf' });
            return;
        }
        const slot = await db_1.default.blockedSlot.upsert({
            where: { turfId_date_hour: { turfId, date, hour: Number(hour) } },
            create: { turfId, date, hour: Number(hour), reason },
            update: { reason },
        });
        res.json({ success: true, slot });
    }
    catch (err) {
        next(err);
    }
});
// DELETE /api/slots/unblock — owner unblock slot (AUTHENTICATED)
exports.slotRouter.delete('/unblock', async (req, res, next) => {
    try {
        const ownerId = verifyOwner(req);
        if (!ownerId) {
            res.status(401).json({ success: false, error: 'Unauthorized: Owner authentication required' });
            return;
        }
        const { turfId, date, hour } = req.body;
        if (!turfId || !date || hour === undefined) {
            res.status(400).json({ success: false, error: 'turfId, date, and hour are required' });
            return;
        }
        const turf = await db_1.default.turf.findFirst({ where: { id: turfId, ownerId } });
        if (!turf) {
            res.status(403).json({ success: false, error: 'Forbidden: You do not own this turf' });
            return;
        }
        await db_1.default.blockedSlot.deleteMany({ where: { turfId, date, hour: Number(hour) } });
        res.json({ success: true, message: 'Slot unblocked successfully' });
    }
    catch (err) {
        next(err);
    }
});
