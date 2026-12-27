import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { sendBookingConfirmationEmail } from '@/lib/email';
import { validateBookingInput } from '@turf/validation';
import { invalidateBookingCache } from '@turf/cache';
import { verifyToken } from '@/lib/jwt';
import { triggerOwnerTransfer } from '@/lib/razorpay';

function generateRef(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const random = Array.from({ length: 8 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join('');
  return `TRF-${random}`;
}

// Helper to notify Socket.IO API server for realtime UI updates (Secured with secret)
async function emitRealtimeEvent(event: string, turfId: string | undefined, ownerId: string | undefined, date: string, payload: unknown) {
  try {
    const apiUrl = process.env.SOCKET_API_URL || 'http://localhost:5000';
    const secret = process.env.INTERNAL_BROADCAST_SECRET || process.env.JWT_SECRET || '';
    await fetch(`${apiUrl}/api/realtime/broadcast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-broadcast-secret': secret,
      },
      body: JSON.stringify({ event, turfId, ownerId, date, payload }),
    });
  } catch (err: any) {
    // Only log a one-liner — full stack on ECONNREFUSED is noise when API server isn't running
    const reason = err?.cause?.code ?? err?.code ?? err?.message ?? 'unknown';
    console.warn(`[Realtime] broadcast skipped — ${reason}`);
  }
}

// POST /api/bookings — RESTRICTED: Only allowed when linked to a verified PAID Payment record.
// Unauthenticated or unpaid requests are rejected with 403.
export async function POST(request: NextRequest) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────────
    const cookieToken = request.cookies.get('auth_token')?.value;
    const authHeader = request.headers.get('authorization');
    const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    const token = cookieToken || headerToken;

    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized: Authentication required to create a booking.' },
        { status: 401 }
      );
    }
    const authPayload = verifyToken(token);
    if (!authPayload?.userId) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid or expired session.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { turfId, date, slots, courtNumber: rawCourt, userName, userPhone, paymentRecordId } = body;
    const courtNumber = rawCourt !== undefined && rawCourt !== null ? Number(rawCourt) : 1;

    // ── Require a paid Payment record ─────────────────────────────────────────
    const isAdmin = authPayload.role === 'ADMIN';
    if (!paymentRecordId && !isAdmin) {
      return NextResponse.json(
        { error: 'Forbidden: A verified payment record is required to create a booking.' },
        { status: 403 }
      );
    }

    if (paymentRecordId) {
      const paymentRecord = await prisma.payment.findUnique({
        where: { id: paymentRecordId },
      });
      if (!paymentRecord) {
        return NextResponse.json(
          { error: 'Forbidden: Payment record not found.' },
          { status: 403 }
        );
      }
      if (paymentRecord.status !== 'PAID') {
        return NextResponse.json(
          { error: 'Forbidden: Payment has not been confirmed. Please complete your payment via the checkout flow.' },
          { status: 403 }
        );
      }
      // Prevent reuse of the same payment record for multiple bookings
      if (paymentRecord.bookingId) {
        return NextResponse.json(
          { error: 'Forbidden: This payment record is already linked to a booking.' },
          { status: 403 }
        );
      }
    }

    const [turf, user] = await Promise.all([
      prisma.turf.findUnique({
        where: { id: turfId },
        select: {
          id: true,
          name: true,
          location: true,
          city: true,
          pricePerHour: true,
          courtCount: true,
          openHour: true,
          closeHour: true,
          isActive: true,
          ownerId: true,
          owner: { select: { name: true, email: true } },
        },
      }),
      prisma.user.findUnique({
        where: { id: authPayload.userId },
        select: { id: true, email: true },
      }),
    ]);

    if (!turf || !turf.isActive) {
      return NextResponse.json({ error: 'Turf not found or inactive' }, { status: 404 });
    }
    if (!user) {
      return NextResponse.json({ error: 'User account not found. Please log in again.' }, { status: 404 });
    }

    // Comprehensive validation including dates, past date check, courtNumber, and operating hours
    const validation = validateBookingInput({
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

    if (!validation.valid) {
      return NextResponse.json({ error: validation.errors[0], errors: validation.errors }, { status: 400 });
    }

    const sortedSlots: number[] = [...(slots as number[])].sort((a, b) => a - b);

    // CRITICAL: totalAmount is strictly calculated server-side based on turf pricing
    const calculatedTotalAmount = turf.pricePerHour * sortedSlots.length;

    // Atomic transaction backed by BookedSlot @@unique([turfId, courtNumber, date, hour]) constraint
    const bookingResult = await prisma.$transaction(async (tx) => {
      // 1. Check blocked slots and legacy unmigrated booking rows in parallel
      const [blocked, legacyBookings] = await Promise.all([
        tx.blockedSlot.findMany({
          where: { turfId, courtNumber, date, hour: { in: sortedSlots } },
          select: { hour: true },
        }),
        tx.booking.findMany({
          where: { turfId, courtNumber, date, status: { in: ['CONFIRMED', 'COMPLETED'] } },
          select: { slots: true },
        }),
      ]);

      if (blocked.length > 0) {
        throw new Error('SLOT_BLOCKED_BY_OWNER');
      }

      const legacyHours = legacyBookings.flatMap((b) => JSON.parse(b.slots) as number[]);
      if (sortedSlots.some((h) => legacyHours.includes(h))) {
        throw new Error('SLOT_ALREADY_BOOKED');
      }

      // 2. Create booking record with verified amount
      const newBooking = await tx.booking.create({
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

      // 3. Insert into normalized unique slot reservation table.
      // Database engine atomically rejects any concurrent race with P2002 unique constraint violation.
      await tx.bookedSlot.createMany({
        data: sortedSlots.map((h) => ({
          bookingId: newBooking.id,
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
          data: { bookingId: newBooking.id },
        });
      }

      return {
        ...newBooking,
        turf: {
          name: turf.name,
          location: turf.location,
          pricePerHour: turf.pricePerHour,
        },
      };
    }, {
      maxWait: 10000, // 10s wait for connection from pool
      timeout: 25000, // 25s timeout for interactive transaction
    });

    const parsedBooking = {
      ...bookingResult,
      slots: JSON.parse(bookingResult.slots) as number[],
    };

    await invalidateBookingCache(turfId, date);

    // Fetch updated booked hours for date & court to broadcast to viewers
    const [allBooked, allBlocked] = await Promise.all([
      prisma.bookedSlot.findMany({
        where: { turfId, courtNumber, date },
        select: { hour: true },
      }),
      prisma.blockedSlot.findMany({
        where: { turfId, courtNumber, date },
        select: { hour: true },
      }),
    ]);
    const updatedBookedHours = [
      ...new Set([...allBooked.map((b) => b.hour), ...allBlocked.map((b) => b.hour)]),
    ];

    // Trigger realtime broadcasts via Socket.IO server:
    // 1. Public turf room ONLY receives sanitized slot availability updates
    // 2. Full customer booking details are sent EXCLUSIVELY to the authenticated owner room
    await Promise.all([
      emitRealtimeEvent('slot_updated', turfId, turf.ownerId, date, {
        turfId,
        date,
        courtNumber,
        bookedHours: updatedBookedHours,
      }),
      emitRealtimeEvent('booking_created', undefined, turf.ownerId, date, parsedBooking),
    ]);

    // Send booking confirmation emails asynchronously using already-loaded turf & user (0 extra DB queries)
    sendBookingConfirmationEmail({
      bookingRef: parsedBooking.bookingRef,
      turfName: turf.name,
      turfLocation: turf.location,
      turfCity: turf.city,
      date: parsedBooking.date,
      courtNumber,
      courtCount: turf.courtCount ?? 1,
      slots: parsedBooking.slots,
      totalAmount: parsedBooking.totalAmount,
      userName: parsedBooking.userName,
      userPhone: parsedBooking.userPhone,
      userEmail: user.email ?? null,
      ownerName: turf.owner?.name ?? 'Turf Owner',
      ownerEmail: turf.owner?.email ?? null,
    }).catch((e) => {
      console.warn('[BookingEmail]', e);
    });

    return NextResponse.json({
      success: true,
      bookingId: parsedBooking.bookingRef,
      bookingRef: parsedBooking.bookingRef,
      booking: parsedBooking,
      status: 'CONFIRMED',
      message: 'Booking confirmed successfully!',
    });
  } catch (err: any) {
    if (err.message === 'SLOT_ALREADY_BOOKED' || err.code === 'P2002') {
      return NextResponse.json(
        { error: 'One or more requested slots were just booked by another user. Please select a different time slot.' },
        { status: 409 }
      );
    }
    if (err.message === 'SLOT_BLOCKED_BY_OWNER') {
      return NextResponse.json(
        { error: 'One or more requested slots are blocked by the owner.' },
        { status: 409 }
      );
    }
    if (err.code === 'P2028') {
      return NextResponse.json(
        { error: 'Booking transaction timed out. Please try again.' },
        { status: 504 }
      );
    }
    console.error('[POST /api/bookings]', err);
    return NextResponse.json({ error: 'Internal server error while processing booking' }, { status: 500 });
  }
}

// GET /api/bookings?turfId=&date= — booked hours for public slot picker
// GET /api/bookings?phone= — user's private booking history (Requires User Authentication)
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const turfId = searchParams.get('turfId');
  const date = searchParams.get('date');
  const phone = searchParams.get('phone');

  try {
    // 1. Availability query (Public: returns only numeric slot availability, no PII)
    if (turfId && date) {
      let resolvedTurfId = turfId;
      const turfRecord = await prisma.turf.findFirst({
        where: {
          OR: [{ id: turfId }, { slug: turfId }],
        },
        select: { id: true },
      });
      if (turfRecord) {
        resolvedTurfId = turfRecord.id;
      }

      const rawCourt = searchParams.get('courtNumber');
      const courtNumber = rawCourt ? Number(rawCourt) : 1;

      const [booked, blocked] = await Promise.all([
        prisma.bookedSlot.findMany({
          where: { turfId: resolvedTurfId, date },
          select: { hour: true, courtNumber: true },
        }),
        prisma.blockedSlot.findMany({
          where: { turfId: resolvedTurfId, date },
          select: { hour: true, courtNumber: true },
        }),
      ]);

      const bookedHoursByCourt: Record<number, number[]> = {};
      for (const b of booked) {
        const cn = b.courtNumber ?? 1;
        if (!bookedHoursByCourt[cn]) bookedHoursByCourt[cn] = [];
        bookedHoursByCourt[cn].push(b.hour);
      }
      for (const b of blocked) {
        const cn = b.courtNumber ?? 1;
        if (!bookedHoursByCourt[cn]) bookedHoursByCourt[cn] = [];
        bookedHoursByCourt[cn].push(b.hour);
      }
      for (const cn of Object.keys(bookedHoursByCourt)) {
        bookedHoursByCourt[Number(cn)] = [...new Set(bookedHoursByCourt[Number(cn)])];
      }

      return NextResponse.json({
        bookedHours: bookedHoursByCourt[courtNumber] ?? [],
        bookedHoursByCourt,
      });
    }

    // 2. Personal booking history query (STRICTLY AUTHENTICATED)
    if (phone) {
      const cookieToken = request.cookies.get('auth_token')?.value;
      const authHeader = request.headers.get('authorization');
      const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
      const token = cookieToken || headerToken;

      if (!token) {
        return NextResponse.json(
          { error: 'Unauthorized: Authentication required to access booking history' },
          { status: 401 }
        );
      }

      const payload = verifyToken(token);
      if (!payload || !payload.userId) {
        return NextResponse.json(
          { error: 'Unauthorized: Invalid or expired session' },
          { status: 401 }
        );
      }

      // Restrict caller from enumerating other users' bookings
      const cleanPhone = phone.trim();
      if (payload.phone !== cleanPhone && payload.role !== 'ADMIN') {
        return NextResponse.json(
          { error: 'Forbidden: You do not have permission to access bookings for this phone number' },
          { status: 403 }
        );
      }

      const bookings = await prisma.booking.findMany({
        where: { userPhone: cleanPhone },
        include: {
          turf: {
            select: { id: true, name: true, location: true, images: true, city: true, slug: true, mapUrl: true, courtCount: true },
          },
          review: {
            select: { id: true, rating: true, comment: true, createdAt: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });

      const now = new Date();

      // Auto-complete any CONFIRMED bookings whose last slot has already ended
      const toComplete: string[] = [];
      for (const b of bookings) {
        if (b.status !== 'CONFIRMED') continue;
        const slots = JSON.parse(b.slots as unknown as string) as number[];
        const lastSlot = Math.max(...slots);
        // Booking ends at lastSlot + 1 hour (e.g. slot 19 = 19:00–20:00)
        const [year, month, day] = b.date.split('-').map(Number);
        const endTime = new Date(year, month - 1, day, lastSlot + 1, 0, 0);
        if (endTime <= now) toComplete.push(b.id);
      }

      if (toComplete.length > 0) {
        // Perform status update + ₹80 owner payout transfer in background
        prisma.booking.updateMany({
          where: { id: { in: toComplete } },
          data: { status: 'COMPLETED' },
        })
          .then(() => {
            for (const completedId of toComplete) {
              const matched = bookings.find((bk) => bk.id === completedId);
              if (matched) {
                triggerOwnerTransfer(matched.id, matched.bookingRef, 'COMPLETED').catch(() => {});
              }
            }
          })
          .catch((err) => console.error('[GET /api/bookings background status update]', err));
      }

      const parsed = bookings.map((b: any) => {
        const slots = JSON.parse(b.slots) as number[];
        const effectiveStatus =
          toComplete.includes(b.id) ? 'COMPLETED' : b.status;
        return {
          ...b,
          status: effectiveStatus,
          slots,
          turf: b.turf
            ? { ...b.turf, images: JSON.parse(b.turf.images) as string[] }
            : null,
        };
      });

      return NextResponse.json({ bookings: parsed });
    }

    return NextResponse.json({ error: 'Provide turfId+date or phone' }, { status: 400 });
  } catch (err) {
    console.error('[GET /api/bookings]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
