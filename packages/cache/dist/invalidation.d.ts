/**
 * Invalidates cached slot availability for a turf on a specific date.
 */
export declare function invalidateSlotCache(turfId: string, date: string): Promise<void>;
/**
 * Invalidates cached slot availability and admin overview stats after a booking mutation.
 */
export declare function invalidateBookingCache(turfId: string, date: string): Promise<void>;
/**
 * Invalidates turf detail caches, bumps the turf list version, and clears admin stats.
 */
export declare function invalidateTurfCache(turf: {
    id: string;
    slug?: string | null;
}): Promise<void>;
/**
 * Invalidates cached admin dashboard stats.
 */
export declare function invalidateAdminStats(): Promise<void>;
