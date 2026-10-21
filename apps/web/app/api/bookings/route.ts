import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { sendBookingConfirmationEmail } from '@/lib/email';

function generateRef(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const random = Array.from({ length: 8 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join('');
  return `TRF-${random}`;
}

// Helper to notify Socket.IO API server for realtime UI updates
async function emitRealtimeEvent(event: string, turfId: string, ownerId: string | undefined, date: string, payload: unknown) {
  try {
    const apiUrl = process.env.SOCKET_API_URL || 'http://localhost:5000';
    await fetch(`${apiUrl}/api/realtime/broadcast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, turfId, ownerId, date, payload }),
    });
  } catch (err) {
    console.warn('[Realtime Broadcast Warning]', err);
  }
}

// POST /api/bookings — create booking with atomic transaction (concurrency lock)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { turfId, date, slots, totalAmount, userName, userPhone } = body;

    if (!turfId || !date || !Array.isArray(slots) || slots.length === 0) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }
    if (!userName?.trim() || !userPhone?.trim()) {
      return NextResponse.json({ error: 'Name and phone are required' }, { status: 400 });
    }

    const turf = await prisma.turf.findUnique({ where: { id: turfId } });
    if (!turf || !turf.isActive) {
      return NextResponse.json({ error: 'Turf not found or inactive' }, { status: 404 });
    }

    // Atomic transaction ensures only ONE user can book the requested slots concurrently
    const bookingResult = await prisma.$transaction(async (tx) => {
      // 1. Check existing confirmed or completed bookings within transaction
      const existingBookings = await tx.booking.findMany({
        where: { turfId, date, status: { in: ['CONFIRMED', 'COMPLETED'] } },
      });

      const bookedHours = existingBookings.flatMap((b) => JSON.parse(b.slots) as number[]);
      const conflictSlots = slots.filter((h: number) => bookedHours.includes(h));
      if (conflictSlots.length > 0) {
        throw new Error('SLOT_ALREADY_BOOKED');
      }

      // 2. Check blocked slots
      const blocked = await tx.blockedSlot.findMany({
        where: { turfId, date, hour: { in: slots } },
      });
      if (blocked.length > 0) {
        throw new Error('SLOT_BLOCKED_BY_OWNER');
      }

      // 3. Upsert user
      const user = await tx.user.upsert({
        where: { phone: userPhone.trim() },
        update: { name: userName.trim() },
        create: { phone: userPhone.trim(), name: userName.trim() },
      });

      // 4. Create booking
      const newBooking = await tx.booking.create({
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
        include: {
          turf: {
            select: { name: true, location: true, pricePerHour: true },
          },
        },
      });

      return newBooking;
    });

    const parsedBooking = {
      ...bookingResult,
      slots: JSON.parse(bookingResult.slots) as number[],
    };

    // Fetch updated booked hours for date to broadcast to all viewers
    const allBookings = await prisma.booking.findMany({
      where: { turfId, date, status: { in: ['CONFIRMED', 'COMPLETED'] } },
      select: { slots: true },
    });
    const allBlocked = await prisma.blockedSlot.findMany({
      where: { turfId, date },
      select: { hour: true },
    });
    const updatedBookedHours = [
      ...new Set([
        ...allBookings.flatMap((b) => JSON.parse(b.slots) as number[]),
        ...allBlocked.map((b) => b.hour),
      ]),
    ];

    // Trigger realtime broadcasts via Socket.IO server
    await Promise.all([
      emitRealtimeEvent('slot_updated', turfId, turf.ownerId, date, {
        turfId,
        date,
        bookedHours: updatedBookedHours,
      }),
      emitRealtimeEvent('booking_created', turfId, turf.ownerId, date, parsedBooking),
    ]);

    // Send booking confirmation emails (non-blocking — errors are swallowed)
    prisma.turf.findUnique({
      where: { id: turfId },
      select: {
        name: true, location: true, city: true,
        owner: { select: { name: true, email: true } },
      },
    }).then((turfFull) => {
      prisma.user.findUnique({
        where: { phone: parsedBooking.userPhone },
        select: { email: true },
      }).then((userRecord) => {
        if (!turfFull) return;
        sendBookingConfirmationEmail({
          bookingRef: parsedBooking.bookingRef,
          turfName: turfFull.name,
          turfLocation: turfFull.location,
          turfCity: turfFull.city,
          date: parsedBooking.date,
          slots: parsedBooking.slots,
          totalAmount: parsedBooking.totalAmount,
          userName: parsedBooking.userName,
          userPhone: parsedBooking.userPhone,
          userEmail: userRecord?.email ?? null,
          ownerName: turfFull.owner?.name ?? 'Turf Owner',
          ownerEmail: turfFull.owner?.email ?? null,
        }).catch((e) => console.warn('[BookingEmail]', e));
      });
    }).catch((e) => console.warn('[BookingEmail:fetch]', e));

    return NextResponse.json({
      success: true,
      bookingId: parsedBooking.bookingRef,
      bookingRef: parsedBooking.bookingRef,
      booking: parsedBooking,
      status: 'CONFIRMED',
      message: 'Booking confirmed successfully!',
    });
  } catch (err: any) {
    if (err.message === 'SLOT_ALREADY_BOOKED') {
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
    console.error('[POST /api/bookings]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// GET /api/bookings?turfId=&date= — booked hours for slot picker
// GET /api/bookings?phone= — user's booking history
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const turfId = searchParams.get('turfId');
  const date = searchParams.get('date');
  const phone = searchParams.get('phone');

  try {
    if (turfId && date) {
      const [bookings, blocked] = await Promise.all([
        prisma.booking.findMany({
          where: { turfId, date, status: { in: ['CONFIRMED', 'COMPLETED'] } },
          select: { slots: true },
        }),
        prisma.blockedSlot.findMany({
          where: { turfId, date },
          select: { hour: true },
        }),
      ]);

      const bookedHours = bookings.flatMap((b) => JSON.parse(b.slots) as number[]);
      const blockedHours = blocked.map((b) => b.hour);

      return NextResponse.json({
        bookedHours: [...new Set([...bookedHours, ...blockedHours])],
      });
    }

    if (phone) {
      const bookings = await prisma.booking.findMany({
        where: { userPhone: phone },
        include: {
          turf: {
            select: { name: true, location: true, images: true, city: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });

      const parsed = bookings.map((b: any) => ({
        ...b,
        slots: JSON.parse(b.slots) as number[],
        turf: b.turf
          ? { ...b.turf, images: JSON.parse(b.turf.images) as string[] }
          : null,
      }));

      return NextResponse.json({ bookings: parsed });
    }

    return NextResponse.json({ error: 'Provide turfId+date or phone' }, { status: 400 });
  } catch (err) {
    console.error('[GET /api/bookings]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
