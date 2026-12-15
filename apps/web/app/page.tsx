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
import HomeClient, { type TurfFromDB } from '@/components/HomeClient';

export const revalidate = 60;

async function getInitialTurfs(): Promise<TurfFromDB[] | undefined> {
  try {
    const version = await getCacheVersion(CACHE_NAMESPACES.TURFS_LIST);
    const cacheKey = cacheKeys.turfList(version, { take: 50 });
    const cached = await cacheGet<{ turfs: TurfFromDB[] }>(cacheKey);
    if (cached?.turfs) {
      return cached.turfs;
    }

    const turfs = await prisma.turf.findMany({
      where: { isActive: true, approvalStatus: 'APPROVED' },
      orderBy: [{ featured: 'desc' }, { rating: 'desc' }, { id: 'desc' }],
      take: 50,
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

    const parsed: TurfFromDB[] = turfs.map((t) => ({
      ...t,
      slug: t.slug || slugify(t.name),
      images: JSON.parse(t.images) as string[],
      amenities: JSON.parse(t.amenities) as { icon: string; label: string }[],
      sports: JSON.parse(t.sports) as string[],
    }));

    cacheSet(cacheKey, { turfs: parsed, nextCursor: null, hasMore: false }, CACHE_TTL.TURF_LIST).catch(() => {});
    return parsed;
  } catch {
    // Fall back to client fetch if DB/build env is unavailable during static prerender
    return undefined;
  }
}

export default async function HomePage() {
  const initialTurfs = await getInitialTurfs();
  return <HomeClient initialTurfs={initialTurfs} />;
}
