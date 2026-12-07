import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateAdmin } from '@/lib/auth-guard';
import { invalidateBookingCache } from '@turf/cache';

// GET /api/admin/bookings?page=1&limit=20&status=&search=
export async function GET(request: NextRequest) {
  const auth = await authenticateAdmin(request);
  if (!auth.success) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.min(50, parseInt(searchParams.get('limit') || '20'));
    const status = searchParams.get('status') || '';
    const search = searchParams.get('search')?.trim() || '';

    const where: any = {};
    if (status && ['CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(status)) {
      where.status = status;
    }
    if (search) {
      // Pre-resolve matching turfIds to avoid expensive cross-table relational OR subqueries in findMany + count
      const matchingTurfs = await prisma.turf.findMany({
        where: { name: { contains: search } },
        select: { id: true },
        take: 50,
      });
      const matchingTurfIds = matchingTurfs.map((t) => t.id);

      where.OR = [
        /^TRF-/i.test(search)
          ? { bookingRef: { startsWith: search.toUpperCase() } }
          : { bookingRef: { contains: search } },
        { userName: { contains: search } },
        { userPhone: { contains: search } },
        ...(matchingTurfIds.length > 0 ? [{ turfId: { in: matchingTurfIds } }] : []),
      ];
    }

    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: {
          turf: { select: { id: true, name: true, location: true, city: true, ownerId: true, owner: { select: { name: true, email: true } } } },
          user: { select: { id: true, name: true, email: true, phone: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.booking.count({ where }),
    ]);

    const parsed = bookings.map((b) => ({
      ...b,
      slots: JSON.parse(b.slots) as number[],
    }));

    return NextResponse.json({ bookings: parsed, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (err) {
    console.error('[GET /api/admin/bookings]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH /api/admin/bookings — update booking status
export async function PATCH(request: NextRequest) {
  const auth = await authenticateAdmin(request);
  if (!auth.success) return auth.response;

  try {
    const { bookingId, status } = await request.json();
    if (!bookingId || !['CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(status)) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    const existing = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!existing) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    if (existing.status === 'COMPLETED' && status === 'CANCELLED') {
      return NextResponse.json({ error: 'Completed bookings cannot be cancelled' }, { status: 400 });
    }

    if (existing.status === 'CANCELLED') {
      return NextResponse.json({ error: 'Cancelled bookings cannot be modified' }, { status: 400 });
    }

    const booking = await prisma.booking.update({
      where: { id: bookingId },
      data: { status },
    });

    // If cancelled, delete booked slots constraint rows to free slots
    if (status === 'CANCELLED') {
      await prisma.bookedSlot.deleteMany({
        where: { bookingId },
      });
    }

    await invalidateBookingCache(booking.turfId, booking.date);

    return NextResponse.json({ success: true, booking });
  } catch (err) {
    console.error('[PATCH /api/admin/bookings]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
