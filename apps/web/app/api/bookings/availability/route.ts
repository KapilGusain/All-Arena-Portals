import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { CACHE_TTL, cacheGet, cacheKeys, cacheMGet, cacheMSet, cacheSet } from '@turf/cache';

type CourtSlotEntry = {
  bookedHours: number[];
  blockedHours: number[];
};

type CachedDateSlots = {
  byCourt?: Record<number, CourtSlotEntry>;
  bookedHours?: number[];
  blockedHours?: number[];
};

// GET /api/bookings/availability?turfId=...&dates=2024-01-01,2024-01-02,...
// Returns slot availability per court for multiple dates in one DB round trip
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
    cacheSet(slugCacheKey, resolvedTurfId, CACHE_TTL.TURF_DETAIL).catch(() => {});
  }

  const keys = dates.map((d) => cacheKeys.slots(resolvedTurfId, d));
  const cachedEntries = await cacheMGet<CachedDateSlots>(keys);

  const availability: Record<string, number[]> = {};
  const availabilityByCourt: Record<string, Record<number, number[]>> = {};
  const missedDates: string[] = [];

  dates.forEach((d, idx) => {
    const hit = cachedEntries[idx];
    if (hit && hit.byCourt) {
      const courtMap: Record<number, number[]> = {};
      for (const [cnStr, entry] of Object.entries(hit.byCourt)) {
        courtMap[Number(cnStr)] = [...new Set([...entry.bookedHours, ...entry.blockedHours])];
      }
      availabilityByCourt[d] = courtMap;
      availability[d] = courtMap[1] ?? [];
    } else {
      availabilityByCourt[d] = {};
      availability[d] = [];
      missedDates.push(d);
    }
  });

  if (missedDates.length > 0) {
    const [booked, blocked] = await Promise.all([
      prisma.bookedSlot.findMany({
        where: { turfId: resolvedTurfId, date: { in: missedDates } },
        select: { date: true, courtNumber: true, hour: true },
      }),
      prisma.blockedSlot.findMany({
        where: { turfId: resolvedTurfId, date: { in: missedDates } },
        select: { date: true, courtNumber: true, hour: true },
      }),
    ]);

    const grouped: Record<string, Record<number, CourtSlotEntry>> = {};
    for (const d of missedDates) {
      grouped[d] = {};
    }
    for (const b of booked) {
      const cn = b.courtNumber ?? 1;
      if (!grouped[b.date][cn]) grouped[b.date][cn] = { bookedHours: [], blockedHours: [] };
      grouped[b.date][cn].bookedHours.push(b.hour);
    }
    for (const b of blocked) {
      const cn = b.courtNumber ?? 1;
      if (!grouped[b.date][cn]) grouped[b.date][cn] = { bookedHours: [], blockedHours: [] };
      grouped[b.date][cn].blockedHours.push(b.hour);
    }

    const toCache: Array<{ key: string; value: CachedDateSlots; ttlSeconds: number }> = [];
    for (const d of missedDates) {
      const byCourt: Record<number, CourtSlotEntry> = {};
      const courtMap: Record<number, number[]> = {};
      for (const [cnStr, entry] of Object.entries(grouped[d])) {
        const cn = Number(cnStr);
        const bookedHours = [...new Set(entry.bookedHours)];
        const blockedHours = [...new Set(entry.blockedHours)];
        byCourt[cn] = { bookedHours, blockedHours };
        courtMap[cn] = [...new Set([...bookedHours, ...blockedHours])];
      }
      availabilityByCourt[d] = courtMap;
      availability[d] = courtMap[1] ?? [];
      toCache.push({
        key: cacheKeys.slots(resolvedTurfId, d),
        value: { byCourt },
        ttlSeconds: CACHE_TTL.SLOTS,
      });
    }

    cacheMSet(toCache).catch(() => {});
  }

  return NextResponse.json({ availability, availabilityByCourt, turfId: resolvedTurfId });
}
