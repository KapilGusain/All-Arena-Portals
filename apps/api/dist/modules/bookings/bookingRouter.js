"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.bookingRouter = void 0;
const express_1 = require("express");
const db_1 = __importDefault(require("@turf/db"));
const validation_1 = require("@turf/validation");
exports.bookingRouter = (0, express_1.Router)();
function generateRef() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const random = Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `TRF-${random}`;
}
// POST /api/bookings — create booking
exports.bookingRouter.post('/', async (req, res, next) => {
    try {
        const { valid, errors } = (0, validation_1.validateBookingInput)(req.body);
        if (!valid) {
            res.status(400).json({ success: false, errors });
            return;
        }
        const { turfId, date, slots, totalAmount, userName, userPhone } = req.body;
        // Check turf
        const turf = await db_1.default.turf.findUnique({ where: { id: turfId } });
        if (!turf || !turf.isActive) {
            res.status(404).json({ success: false, error: 'Turf not found or inactive' });
            return;
        }
        // Check existing booking conflicts
        const existing = await db_1.default.booking.findMany({
            where: { turfId, date, status: { in: ['CONFIRMED', 'COMPLETED'] } },
        });
        const bookedHours = existing.flatMap((b) => JSON.parse(b.slots));
        const conflict = slots.some((h) => bookedHours.includes(h));
        if (conflict) {
            res.status(409).json({ success: false, error: 'One or more requested slots are already booked' });
            return;
        }
        // Check blocked slots
        const blocked = await db_1.default.blockedSlot.findMany({
            where: { turfId, date, hour: { in: slots } },
        });
        if (blocked.length > 0) {
            res.status(409).json({ success: false, error: 'One or more slots are blocked by the owner' });
            return;
        }
        const user = await db_1.default.user.upsert({
            where: { phone: userPhone.trim() },
            update: { name: userName.trim() },
            create: { phone: userPhone.trim(), name: userName.trim() },
        });
        const booking = await db_1.default.booking.create({
            data: {
                bookingRef: generateRef(),
                turfId,
                userId: user.id,
                userName: userName.trim(),
                userPhone: userPhone.trim(),
                date,
                slots: JSON.stringify(slots.sort((a, b) => a - b)),
                totalAmount: totalAmount ?? turf.pricePerHour * slots.length,
                status: 'CONFIRMED',
            },
        });
        res.json({
            success: true,
            bookingRef: booking.bookingRef,
            booking,
            message: 'Booking confirmed successfully',
        });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/bookings — list bookings by userPhone or turfId
exports.bookingRouter.get('/', async (req, res, next) => {
    try {
        const { turfId, phone, date, status } = req.query;
        const where = {};
        if (turfId && typeof turfId === 'string')
            where.turfId = turfId;
        if (phone && typeof phone === 'string')
            where.userPhone = phone;
        if (date && typeof date === 'string')
            where.date = date;
        if (status && typeof status === 'string' && status !== 'all') {
            where.status = status.toUpperCase();
        }
        const bookings = await db_1.default.booking.findMany({
            where,
            include: { turf: { select: { name: true, location: true, images: true } } },
            orderBy: { createdAt: 'desc' },
        });
        const parsed = bookings.map((b) => ({
            ...b,
            slots: JSON.parse(b.slots),
        }));
        res.json({ success: true, bookings: parsed });
    }
    catch (err) {
        next(err);
    }
});
