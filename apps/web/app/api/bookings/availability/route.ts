import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { CACHE_TTL, cacheGet, cacheKeys, cacheMGet, cacheMSet, cacheSet } from '@turf/cache';

type CachedDateSlots = {
  bookedHours: number[];
  blockedHours: number[];
};

// GET /api/bookings/availability?turfId=...&dates=2024-01-01,2024-01-02,...
// Returns slot availability for multiple dates in one DB round trip
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const turfId = searchParams.get('turfId');
  const datesParam = searchParams.get('dates');

  if (!turfId || !datesParam) {
    return NextResponse.json({ error: 'turfId and dates are required' }, { status: 400 });
  }

  const dates = datesParam.split(',').filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 14);
  if (dates.length === 0) {
    return NextResponse.json({ error: 'No valid dates provided' }, { status: 400 });
  }

  // Resolve turfId (accepts CUID or slug) via Valkey first to avoid DB hit on cached availability requests
  const slugCacheKey = `turf:resolve:${turfId}`;
  let resolvedTurfId = await cacheGet<string>(slugCacheKey);

  if (!resolvedTurfId) {
    const turf = await prisma.turf.findFirst({
      where: { OR: [{ id: turfId }, { slug: turfId }], isActive: true, approvalStatus: 'APPROVED' },
      select: { id: true },
    });

    if (!turf) {
      return NextResponse.json({ error: 'Turf not found' }, { status: 404 });
    }
    resolvedTurfId = turf.id;
    await cacheSet(slugCacheKey, resolvedTurfId, CACHE_TTL.TURF_DETAIL);
  }

  const keys = dates.map((d) => cacheKeys.slots(resolvedTurfId, d));
  const cachedEntries = await cacheMGet<CachedDateSlots>(keys);

  const availability: Record<string, number[]> = {};
  const missedDates: string[] = [];

  dates.forEach((d, idx) => {
    const hit = cachedEntries[idx];
    if (hit) {
      availability[d] = [...new Set([...hit.bookedHours, ...hit.blockedHours])];
    } else {
      availability[d] = [];
      missedDates.push(d);
    }
  });

  if (missedDates.length > 0) {
    const [booked, blocked] = await Promise.all([
      prisma.bookedSlot.findMany({
        where: { turfId: resolvedTurfId, date: { in: missedDates } },
        select: { date: true, hour: true },
      }),
      prisma.blockedSlot.findMany({
        where: { turfId: resolvedTurfId, date: { in: missedDates } },
        select: { date: true, hour: true },
      }),
    ]);

    const grouped: Record<string, CachedDateSlots> = {};
    for (const d of missedDates) {
      grouped[d] = { bookedHours: [], blockedHours: [] };
    }
    for (const b of booked) grouped[b.date]?.bookedHours.push(b.hour);
    for (const b of blocked) grouped[b.date]?.blockedHours.push(b.hour);

    const toCache: Array<{ key: string; value: CachedDateSlots; ttlSeconds: number }> = [];
    for (const d of missedDates) {
      const entry = {
        bookedHours: [...new Set(grouped[d].bookedHours)],
        blockedHours: [...new Set(grouped[d].blockedHours)],
      };
      availability[d] = [...new Set([...entry.bookedHours, ...entry.blockedHours])];
      toCache.push({
        key: cacheKeys.slots(resolvedTurfId, d),
        value: entry,
        ttlSeconds: CACHE_TTL.SLOTS,
      });
    }

    await cacheMSet(toCache);
  }

  return NextResponse.json({ availability, turfId: resolvedTurfId });
}
