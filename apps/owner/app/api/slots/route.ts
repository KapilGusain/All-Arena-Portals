import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/slots?turfId=&date= — returns booked + blocked hours for a date
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const turfId = searchParams.get('turfId');
  const date = searchParams.get('date');

  if (!turfId || !date) {
    return NextResponse.json({ error: 'turfId and date are required' }, { status: 400 });
  }

  try {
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

    const bookedHours = bookings.flatMap((b: { slots: string }) => JSON.parse(b.slots) as number[]);
    const blockedHours = blocked.map((b: { hour: number }) => b.hour);

    return NextResponse.json({ bookedHours, blockedHours });
  } catch (err) {
    console.error('[GET /api/slots]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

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

async function broadcastUpdatedSlots(turfId: string, ownerId: string | undefined, date: string) {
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
  const unavailable = [...new Set([...bookedHours, ...blockedHours])];

  await emitRealtimeEvent('slot_updated', turfId, ownerId, date, {
    turfId,
    date,
    bookedHours: unavailable,
    blockedHours,
  });
}

// POST /api/slots — block a slot
export async function POST(request: NextRequest) {
  try {
    const { turfId, date, hour, reason, ownerId } = await request.json();
    if (!turfId || !date || hour === undefined) {
      return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
    }

    // Verify ownership if ownerId provided
    if (ownerId) {
      const turf = await prisma.turf.findFirst({ where: { id: turfId, ownerId } });
      if (!turf) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    await prisma.blockedSlot.upsert({
      where: { turfId_date_hour: { turfId, date, hour } },
      create: { turfId, date, hour, reason },
      update: { reason },
    });

    await broadcastUpdatedSlots(turfId, ownerId, date);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[POST /api/slots]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/slots — unblock a slot or all slots for a date
export async function DELETE(request: NextRequest) {
  try {
    const { turfId, date, hour, ownerId } = await request.json();
    if (!turfId || !date) {
      return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
    }

    // Verify ownership if ownerId provided
    if (ownerId) {
      const turf = await prisma.turf.findFirst({ where: { id: turfId, ownerId } });
      if (!turf) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    if (hour === null || hour === undefined) {
      // Unblock all for date
      await prisma.blockedSlot.deleteMany({ where: { turfId, date } });
    } else {
      await prisma.blockedSlot.deleteMany({ where: { turfId, date, hour } });
    }

    await broadcastUpdatedSlots(turfId, ownerId, date);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[DELETE /api/slots]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
