import { bumpCacheVersion, cacheDel } from './cache';
import { CACHE_NAMESPACES, cacheKeys } from './keys';

/**
 * Invalidates cached slot availability for a turf on a specific date.
 */
export async function invalidateSlotCache(turfId: string, date: string): Promise<void> {
  await cacheDel(cacheKeys.slots(turfId, date));
}

/**
 * Invalidates cached slot availability and admin overview stats after a booking mutation.
 */
export async function invalidateBookingCache(turfId: string, date: string): Promise<void> {
  await Promise.all([
    cacheDel(cacheKeys.slots(turfId, date)),
    cacheDel(cacheKeys.adminStats()),
    bumpCacheVersion(CACHE_NAMESPACES.OWNER_BOOKINGS),
  ]);
}

/**
 * Invalidates turf detail caches, bumps the turf list version, and clears admin stats.
 */
export async function invalidateTurfCache(turf: {
  id: string;
  slug?: string | null;
}): Promise<void> {
  const keys = [
    cacheKeys.turfDetail(turf.id),
    cacheKeys.apiTurfDetail(turf.id),
    cacheKeys.adminStats(),
  ];
  if (turf.slug) {
    keys.push(cacheKeys.turfDetail(turf.slug));
  }
  await Promise.all([
    cacheDel(...keys),
    bumpCacheVersion(CACHE_NAMESPACES.TURFS_LIST),
  ]);
}

/**
 * Invalidates cached admin dashboard stats.
 */
export async function invalidateAdminStats(): Promise<void> {
  await cacheDel(cacheKeys.adminStats());
}
