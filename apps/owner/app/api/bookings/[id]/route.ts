import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateOwner } from '@/lib/auth-guard';
import { invalidateBookingCache } from '@turf/cache';

// PATCH /api/bookings/[id] — update booking status (complete / cancel)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateOwner(request);
  if (!auth.success) return auth.response;

  try {
    const { id } = await params;
    const { status } = await request.json();

    const allowed = ['CONFIRMED', 'COMPLETED', 'CANCELLED'];
    if (!allowed.includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { turf: { select: { ownerId: true } } },
    });

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    if (!booking.turf || booking.turf.ownerId !== auth.owner.ownerId) {
      return NextResponse.json({ error: 'Access denied: You do not own this booking' }, { status: 403 });
    }

    const updated = await prisma.booking.update({
      where: { id },
      data: { status },
    });

    // If cancelled, release slot constraint
    if (status === 'CANCELLED') {
      await prisma.bookedSlot.deleteMany({
        where: { bookingId: id },
      });
    }

    await invalidateBookingCache(booking.turfId, booking.date);

    return NextResponse.json({
      success: true,
      booking: { ...updated, slots: JSON.parse(updated.slots) },
    });
  } catch (err) {
    console.error('[PATCH /api/bookings/[id]]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// GET /api/bookings/[id] — get a single booking by id
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateOwner(request);
  if (!auth.success) return auth.response;

  try {
    const { id } = await params;
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { turf: true },
    });

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    if (!booking.turf || booking.turf.ownerId !== auth.owner.ownerId) {
      return NextResponse.json({ error: 'Access denied: You do not own this booking' }, { status: 403 });
    }

    return NextResponse.json({ booking: { ...booking, slots: JSON.parse(booking.slots) } });
  } catch (err) {
    console.error('[GET /api/bookings/[id]]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
