import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// ─── Generate short booking reference ─────────────────────────────────────────
function generateRef(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const random = Array.from({ length: 8 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join('');
  return `TRF-${random}`;
}

// ─── POST /api/bookings — create a booking (auto-confirmed) ───────────────────
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { turfId, date, slots, totalAmount, userName, userPhone } = body;

    // Validate required fields
    if (!turfId || !date || !Array.isArray(slots) || slots.length === 0) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }
    if (!userName?.trim() || !userPhone?.trim()) {
      return NextResponse.json({ error: 'Name and phone are required' }, { status: 400 });
    }

    // Check turf exists and is active
    const turf = await prisma.turf.findUnique({ where: { id: turfId } });
    if (!turf || !turf.isActive) {
      return NextResponse.json({ error: 'Turf not found or inactive' }, { status: 404 });
    }

    // Check for slot conflicts — reject if any requested slot is already booked
    const existingBookings = await prisma.booking.findMany({
      where: {
        turfId,
        date,
        status: { in: ['CONFIRMED', 'COMPLETED'] },
      },
    });

    const bookedHours = existingBookings.flatMap((b: { slots: string }) =>
      JSON.parse(b.slots) as number[]
    );

    const conflict = slots.some((h: number) => bookedHours.includes(h));
    if (conflict) {
      return NextResponse.json(
        { error: 'One or more slots are already booked. Please refresh and try again.' },
        { status: 409 }
      );
    }

    // Check for blocked slots
    const blocked = await prisma.blockedSlot.findMany({
      where: {
        turfId,
        date,
        hour: { in: slots },
      },
    });
    if (blocked.length > 0) {
      return NextResponse.json(
        { error: 'One or more slots are blocked by the owner.' },
        { status: 409 }
      );
    }

    // Create booking — auto CONFIRMED (no admin approval needed)
    const booking = await prisma.booking.create({
      data: {
        bookingRef: generateRef(),
        turfId,
        userName: userName.trim(),
        userPhone: userPhone.trim(),
        date,
        slots: JSON.stringify(slots.sort((a: number, b: number) => a - b)),
        totalAmount: totalAmount ?? turf.pricePerHour * slots.length,
        status: 'CONFIRMED',
      },
    });

    return NextResponse.json({
      success: true,
      bookingId: booking.bookingRef,
      status: 'CONFIRMED',
      message: 'Booking confirmed successfully!',
    });
  } catch (err) {
    console.error('[POST /api/bookings]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ─── GET /api/bookings?turfId=&date= — booked hours for a turf on a date ─────
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const turfId = searchParams.get('turfId');
  const date = searchParams.get('date');
  const phone = searchParams.get('phone'); // for user's own booking history

  try {
    // Return booked hours for a given turf + date (used by slot picker)
    if (turfId && date) {
      const bookings = await prisma.booking.findMany({
        where: {
          turfId,
          date,
          status: { in: ['CONFIRMED', 'COMPLETED'] },
        },
        select: { slots: true },
      });

      const bookedHours = bookings.flatMap((b: { slots: string }) =>
        JSON.parse(b.slots) as number[]
      );

      // Also include blocked slots
      const blocked = await prisma.blockedSlot.findMany({
        where: { turfId, date },
        select: { hour: true },
      });

      return NextResponse.json({
        bookedHours: [...new Set([...bookedHours, ...blocked.map((b: { hour: number }) => b.hour)])],
      });
    }

    // Return a user's bookings by phone number
    if (phone) {
      const bookings = await prisma.booking.findMany({
        where: { userPhone: phone },
        include: { turf: { select: { name: true, location: true, images: true } } },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });

      return NextResponse.json({ bookings });
    }

    return NextResponse.json({ error: 'Provide turfId+date or phone' }, { status: 400 });
  } catch (err) {
    console.error('[GET /api/bookings]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
