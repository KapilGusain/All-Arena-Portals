import { Router, Request, Response, NextFunction } from 'express';
import prisma from '@turf/db';
import { validateBookingInput } from '@turf/validation';

export const bookingRouter = Router();

function generateRef(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const random = Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `TRF-${random}`;
}

// POST /api/bookings — create booking
bookingRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { valid, errors } = validateBookingInput(req.body);
    if (!valid) {
      res.status(400).json({ success: false, errors });
      return;
    }

    const { turfId, date, slots, totalAmount, userName, userPhone } = req.body;

    // Check turf
    const turf = await prisma.turf.findUnique({ where: { id: turfId } });
    if (!turf || !turf.isActive) {
      res.status(404).json({ success: false, error: 'Turf not found or inactive' });
      return;
    }

    // Check existing booking conflicts
    const existing = await prisma.booking.findMany({
      where: { turfId, date, status: { in: ['CONFIRMED', 'COMPLETED'] } },
    });
    const bookedHours = existing.flatMap((b) => JSON.parse(b.slots) as number[]);
    const conflict = slots.some((h: number) => bookedHours.includes(h));

    if (conflict) {
      res.status(409).json({ success: false, error: 'One or more requested slots are already booked' });
      return;
    }

    // Check blocked slots
    const blocked = await prisma.blockedSlot.findMany({
      where: { turfId, date, hour: { in: slots } },
    });
    if (blocked.length > 0) {
      res.status(409).json({ success: false, error: 'One or more slots are blocked by the owner' });
      return;
    }

    const user = await prisma.user.upsert({
      where: { phone: userPhone.trim() },
      update: { name: userName.trim() },
      create: { phone: userPhone.trim(), name: userName.trim() },
    });

    const booking = await prisma.booking.create({
      data: {
        bookingRef: generateRef(),
        turfId,
        userId: user.id,
        userName: userName.trim(),
        userPhone: userPhone.trim(),
        date,
        slots: JSON.stringify(slots.sort((a: number, b: number) => a - b)),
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
  } catch (err) {
    next(err);
  }
});

// GET /api/bookings — list bookings by userPhone or turfId
bookingRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { turfId, phone, date, status } = req.query;

    const where: Record<string, unknown> = {};
    if (turfId && typeof turfId === 'string') where.turfId = turfId;
    if (phone && typeof phone === 'string') where.userPhone = phone;
    if (date && typeof date === 'string') where.date = date;
    if (status && typeof status === 'string' && status !== 'all') {
      where.status = status.toUpperCase();
    }

    const bookings = await prisma.booking.findMany({
      where,
      include: { turf: { select: { name: true, location: true, images: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const parsed = bookings.map((b) => ({
      ...b,
      slots: JSON.parse(b.slots) as number[],
    }));

    res.json({ success: true, bookings: parsed });
  } catch (err) {
    next(err);
  }
});
