import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateOwner } from '@/lib/auth-guard';
import {
  CACHE_NAMESPACES,
  CACHE_TTL,
  cacheGet,
  cacheKeys,
  cacheSet,
  getCacheVersion,
} from '@turf/cache';

// GET /api/bookings?status=&turfId= — bookings for authenticated owner's turfs (latest date first, cached)
export async function GET(request: NextRequest) {
  const auth = await authenticateOwner(request);
  if (!auth.success) return auth.response;

  const ownerId = auth.owner.ownerId;
  const { searchParams } = new URL(request.url);
  const turfId = searchParams.get('turfId');
  const status = searchParams.get('status');

  try {
    const version = await getCacheVersion(CACHE_NAMESPACES.OWNER_BOOKINGS);
    const cacheKey = cacheKeys.ownerBookings(ownerId, version, { turfId, status });
    const cached = await cacheGet<unknown[]>(cacheKey);
    if (cached) {
      return NextResponse.json({ bookings: cached });
    }

    // Get all turfs belonging to this authenticated owner
    const ownerTurfs = await prisma.turf.findMany({
      where: { ownerId },
      select: { id: true },
    });
    const turfIds = ownerTurfs.map((t) => t.id);

    if (turfIds.length === 0) {
      return NextResponse.json({ bookings: [] });
    }

    if (turfId && !turfIds.includes(turfId)) {
      return NextResponse.json({ error: 'Access denied: Turf not owned by you' }, { status: 403 });
    }

    const whereClause: Record<string, unknown> = {
      turfId: turfId ? turfId : { in: turfIds },
    };
    if (status && status !== 'all') {
      whereClause.status = status.toUpperCase();
    }

    const bookings = await prisma.booking.findMany({
      where: whereClause,
      select: {
        id: true,
        bookingRef: true,
        turfId: true,
        userName: true,
        userPhone: true,
        date: true,
        courtNumber: true,
        slots: true,
        totalAmount: true,
        status: true,
        createdAt: true,
        turf: {
          select: { name: true, location: true, pricePerHour: true, courtCount: true },
        },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    });

    const parsed = bookings.map((b) => ({
      ...b,
      slots: (JSON.parse(b.slots) as number[]).sort((a, c) => a - c),
    }));

    await cacheSet(cacheKey, parsed, CACHE_TTL.OWNER_BOOKINGS);

    return NextResponse.json({ bookings: parsed });
  } catch (err) {
    console.error('[GET /api/bookings (owner)]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
