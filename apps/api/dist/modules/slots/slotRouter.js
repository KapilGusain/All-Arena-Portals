"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.slotRouter = void 0;
const express_1 = require("express");
const db_1 = __importDefault(require("@turf/db"));
exports.slotRouter = (0, express_1.Router)();
// GET /api/slots?turfId=&date=
exports.slotRouter.get('/', async (req, res, next) => {
    try {
        const { turfId, date } = req.query;
        if (!turfId || !date || typeof turfId !== 'string' || typeof date !== 'string') {
            res.status(400).json({ success: false, error: 'turfId and date query parameters are required' });
            return;
        }
        const [bookings, blocked] = await Promise.all([
            db_1.default.booking.findMany({
                where: { turfId, date, status: { in: ['CONFIRMED', 'COMPLETED'] } },
                select: { slots: true },
            }),
            db_1.default.blockedSlot.findMany({
                where: { turfId, date },
                select: { hour: true },
            }),
        ]);
        const bookedHours = bookings.flatMap((b) => JSON.parse(b.slots));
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
// POST /api/slots/block — owner block slot
exports.slotRouter.post('/block', async (req, res, next) => {
    try {
        const { turfId, date, hour, reason } = req.body;
        if (!turfId || !date || hour === undefined) {
            res.status(400).json({ success: false, error: 'turfId, date, and hour are required' });
            return;
        }
        const slot = await db_1.default.blockedSlot.upsert({
            where: { turfId_date_hour: { turfId, date, hour } },
            create: { turfId, date, hour, reason },
            update: { reason },
        });
        res.json({ success: true, slot });
    }
    catch (err) {
        next(err);
    }
});
// DELETE /api/slots/unblock — owner unblock slot
exports.slotRouter.delete('/unblock', async (req, res, next) => {
    try {
        const { turfId, date, hour } = req.body;
        if (!turfId || !date || hour === undefined) {
            res.status(400).json({ success: false, error: 'turfId, date, and hour are required' });
            return;
        }
        await db_1.default.blockedSlot.deleteMany({ where: { turfId, date, hour } });
        res.json({ success: true, message: 'Slot unblocked successfully' });
    }
    catch (err) {
        next(err);
    }
});
