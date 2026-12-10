import { Router, Request, Response, NextFunction } from 'express';
import prisma from '@turf/db';
import { validateBookingInput } from '@turf/validation';
import { invalidateBookingCache } from '@turf/cache';
import jwt from 'jsonwebtoken';

export const bookingRouter = Router();

function generateRef(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const random = Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `TRF-${random}`;
}

// POST /api/bookings — RESTRICTED: Requires a JWT token AND a verified PAID Payment record.
bookingRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────────
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

    if (!token) {
      res.status(401).json({ success: false, error: 'Unauthorized: Authentication required.' });
      return;
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      res.status(500).json({ success: false, error: 'Server configuration error.' });
      return;
    }

    let jwtPayload: any;
    try {
      jwtPayload = jwt.verify(token, jwtSecret);
    } catch {
      res.status(401).json({ success: false, error: 'Unauthorized: Invalid or expired token.' });
      return;
    }

    const { turfId, date, slots, courtNumber: rawCourt, userName, userPhone, paymentRecordId } = req.body;
    const courtNumber = rawCourt !== undefined && rawCourt !== null ? Number(rawCourt) : 1;

    // ── Require a paid Payment record (admins may bypass for walk-in bookings) ─
    const isAdmin = jwtPayload.role === 'ADMIN';
    if (!paymentRecordId && !isAdmin) {
      res.status(403).json({
        success: false,
        error: 'Forbidden: A verified payment record is required to create a booking.',
      });
      return;
    }

    if (paymentRecordId) {
      const paymentRecord = await prisma.payment.findUnique({ where: { id: paymentRecordId } });
      if (!paymentRecord) {
        res.status(403).json({ success: false, error: 'Forbidden: Payment record not found.' });
        return;
      }
      if (paymentRecord.status !== 'PAID') {
        res.status(403).json({
          success: false,
          error: 'Forbidden: Payment has not been confirmed. Complete your payment via the checkout flow.',
        });
        return;
      }
      if (paymentRecord.bookingId) {
        res.status(403).json({
          success: false,
          error: 'Forbidden: This payment record is already linked to a booking.',
        });
        return;
      }
    }

    const turf = await prisma.turf.findUnique({ where: { id: turfId } });
    if (!turf || !turf.isActive) {
      res.status(404).json({ success: false, error: 'Turf not found or inactive' });
      return;
    }

    // Comprehensive validation including operating hours
    const { valid, errors } = validateBookingInput({
      turfId,
      date,
      slots,
      courtNumber,
      courtCount: turf.courtCount ?? 1,
      userName,
      userPhone,
      openHour: turf.openHour,
      closeHour: turf.closeHour,
    });

    if (!valid) {
      res.status(400).json({ success: false, errors, error: errors[0] });
      return;
    }

    const sortedSlots = [...(slots as number[])].sort((a, b) => a - b);

    // CRITICAL: totalAmount is strictly calculated server-side
    const calculatedTotalAmount = turf.pricePerHour * sortedSlots.length;

    // Atomic transaction backed by BookedSlot @@unique([turfId, courtNumber, date, hour]) constraint
    const newBooking = await prisma.$transaction(async (tx) => {
      // 1. Check blocked slots and upsert user in parallel
      const [blocked, user] = await Promise.all([
        tx.blockedSlot.findMany({
          where: { turfId, courtNumber, date, hour: { in: sortedSlots } },
          select: { hour: true },
        }),
        tx.user.upsert({
          where: { phone: userPhone.trim() },
          update: { name: userName.trim() },
          create: { phone: userPhone.trim(), name: userName.trim() },
        }),
      ]);

      if (blocked.length > 0) {
        const err = new Error('SLOT_BLOCKED_BY_OWNER');
        (err as any).statusCode = 409;
        throw err;
      }

      // 2. Create booking
      const created = await tx.booking.create({
        data: {
          bookingRef: generateRef(),
          turfId,
          userId: user.id,
          userName: userName.trim(),
          userPhone: userPhone.trim(),
          date,
          courtNumber,
          slots: JSON.stringify(sortedSlots),
          totalAmount: calculatedTotalAmount,
          status: 'CONFIRMED',
        },
      });

      // 3. Create unique slot reservation entries (atomically rejects concurrent races via P2002)
      await tx.bookedSlot.createMany({
        data: sortedSlots.map((h) => ({
          bookingId: created.id,
          turfId,
          courtNumber,
          date,
          hour: h,
        })),
      });

      // 4. Link payment record if provided
      if (paymentRecordId) {
        await tx.payment.update({
          where: { id: paymentRecordId },
          data: { bookingId: created.id },
        });
      }

      return created;
    }, {
      maxWait: 10000,
      timeout: 25000,
    });

    await invalidateBookingCache(turfId, date);

    res.json({
      success: true,
      bookingRef: newBooking.bookingRef,
      booking: newBooking,
      message: 'Booking confirmed successfully',
    });
  } catch (err: any) {
    if (err.message === 'SLOT_ALREADY_BOOKED' || err.code === 'P2002') {
      res.status(409).json({
        success: false,
        error: 'One or more requested slots are already booked by another user',
      });
      return;
    }
    if (err.message === 'SLOT_BLOCKED_BY_OWNER') {
      res.status(409).json({
        success: false,
        error: 'One or more requested slots are blocked by the owner',
      });
      return;
    }
    next(err);
  }
});

// GET /api/bookings — list bookings (Availability is public, personal history requires auth)
bookingRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { turfId, phone, date, status } = req.query;

    // 1. Slot availability query (Public)
    if (turfId && date && !phone) {
      const [booked, blocked] = await Promise.all([
        prisma.bookedSlot.findMany({
          where: { turfId: String(turfId), date: String(date) },
          select: { hour: true },
        }),
        prisma.blockedSlot.findMany({
          where: { turfId: String(turfId), date: String(date) },
          select: { hour: true },
        }),
      ]);
      const bookedHours = [...new Set([...booked.map((b) => b.hour), ...blocked.map((b) => b.hour)])];
      res.json({ success: true, bookedHours });
      return;
    }

    // 2. Personal booking query by phone (AUTHENTICATED)
    if (phone && typeof phone === 'string') {
      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

      if (!token) {
        res.status(401).json({ success: false, error: 'Unauthorized: Authentication required to view bookings' });
        return;
      }

      const secret = process.env.JWT_SECRET;
      if (!secret) {
        res.status(500).json({ success: false, error: 'Server configuration error' });
        return;
      }

      let payload: any;
      try {
        payload = jwt.verify(token, secret);
      } catch {
        res.status(401).json({ success: false, error: 'Unauthorized: Invalid token' });
        return;
      }

      if (payload.phone !== phone && payload.role !== 'ADMIN') {
        res.status(403).json({ success: false, error: 'Forbidden: You cannot view bookings for another user' });
        return;
      }

      const where: Record<string, unknown> = { userPhone: phone };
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
      return;
    }

    res.status(400).json({ success: false, error: 'Provide turfId+date or authenticated phone query' });
  } catch (err) {
    next(err);
  }
});
