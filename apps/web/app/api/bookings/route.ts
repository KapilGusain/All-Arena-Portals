import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

function generateRef(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const random = Array.from({ length: 8 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join('');
  return `TRF-${random}`;
}

// POST /api/bookings — create booking (auto-confirmed, real-time conflict check)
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

    // Check conflict with existing bookings
    const existingBookings = await prisma.booking.findMany({
      where: { turfId, date, status: { in: ['CONFIRMED', 'COMPLETED'] } },
    });
    const bookedHours = existingBookings.flatMap((b) => JSON.parse(b.slots) as number[]);
    if (slots.some((h: number) => bookedHours.includes(h))) {
      return NextResponse.json(
        { error: 'One or more slots are already booked. Please refresh and try again.' },
        { status: 409 }
      );
    }

    // Check blocked slots
    const blocked = await prisma.blockedSlot.findMany({
      where: { turfId, date, hour: { in: slots } },
    });
    if (blocked.length > 0) {
      return NextResponse.json(
        { error: 'One or more slots are blocked by the owner.' },
        { status: 409 }
      );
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
