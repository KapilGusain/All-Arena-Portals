import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { slugify } from '@/lib/utils';
import {
  CACHE_NAMESPACES,
  CACHE_TTL,
  cacheGet,
  cacheKeys,
  cacheSet,
  getCacheVersion,
} from '@turf/cache';

// GET /api/turfs — list active approved turfs with optional filtering and cursor pagination
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const city = searchParams.get('city')?.trim();
    const sport = searchParams.get('sport')?.trim();
    const surface = searchParams.get('surface')?.trim();
    const take = Math.min(50, parseInt(searchParams.get('take') || '50'));
    const cursor = searchParams.get('cursor') || undefined;

    const version = await getCacheVersion(CACHE_NAMESPACES.TURFS_LIST);
    const cacheKey = cacheKeys.turfList(version, { city, surface, take, cursor });

    type CachedTurfList = {
      turfs: Array<{
        sports: string[];
        [key: string]: unknown;
      }>;
      nextCursor: string | null;
      hasMore: boolean;
    };

    let cached = await cacheGet<CachedTurfList>(cacheKey);

    if (!cached) {
      const where: any = { isActive: true, approvalStatus: 'APPROVED' };
      if (city) where.city = city;
      if (surface) where.surface = surface;
      // sport filtering remains client-side since sports is a JSON text field (no index)

      const turfs = await prisma.turf.findMany({
        where,
        orderBy: [{ featured: 'desc' }, { rating: 'desc' }, { id: 'desc' }],
        take: take + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        select: {
          id: true, name: true, tagline: true, slug: true,
          location: true, city: true, mapUrl: true,
          rating: true, reviewCount: true, pricePerHour: true,
          surface: true, size: true, dimensions: true, capacity: true,
          images: true, amenities: true, sports: true,
          featured: true, badge: true,
          openHour: true, closeHour: true,
        },
      });

      const hasMore = turfs.length > take;
      const results = hasMore ? turfs.slice(0, take) : turfs;
      const nextCursor = hasMore ? results[results.length - 1].id : null;

      const parsed = results.map((t) => ({
        ...t,
        slug: t.slug || slugify(t.name),
        images: JSON.parse(t.images) as string[],
        amenities: JSON.parse(t.amenities) as { icon: string; label: string }[],
        sports: JSON.parse(t.sports) as string[],
      }));

      cached = { turfs: parsed, nextCursor, hasMore };
      // Fire-and-forget cache warm so Valkey write RTT never blocks the HTTP response
      cacheSet(cacheKey, cached, CACHE_TTL.TURF_LIST).catch(() => {});
    }

    // sport client-side filter (JSON text, no DB index)
    const filtered = sport
      ? cached.turfs.filter((t) => t.sports.some((s: string) => s.toLowerCase() === sport.toLowerCase()))
      : cached.turfs;

    return NextResponse.json(
      {
        turfs: filtered,
        nextCursor: cached.nextCursor,
        hasMore: cached.hasMore,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
        },
      }
    );
  } catch (err) {
    console.error('[GET /api/turfs]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
