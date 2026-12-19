"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.invalidateSlotCache = invalidateSlotCache;
exports.invalidateBookingCache = invalidateBookingCache;
exports.invalidateTurfCache = invalidateTurfCache;
exports.invalidateAdminStats = invalidateAdminStats;
const cache_1 = require("./cache");
const keys_1 = require("./keys");
/**
 * Invalidates cached slot availability for a turf on a specific date.
 */
async function invalidateSlotCache(turfId, date) {
    await (0, cache_1.cacheDel)(keys_1.cacheKeys.slots(turfId, date));
}
/**
 * Invalidates cached slot availability and admin overview stats after a booking mutation.
 */
async function invalidateBookingCache(turfId, date) {
    await Promise.all([
        (0, cache_1.cacheDel)(keys_1.cacheKeys.slots(turfId, date)),
        (0, cache_1.cacheDel)(keys_1.cacheKeys.adminStats()),
        (0, cache_1.bumpCacheVersion)(keys_1.CACHE_NAMESPACES.OWNER_BOOKINGS),
    ]);
}
/**
 * Invalidates turf detail caches, bumps the turf list version, and clears admin stats.
 */
async function invalidateTurfCache(turf) {
    const keys = [
        keys_1.cacheKeys.turfDetail(turf.id),
        keys_1.cacheKeys.apiTurfDetail(turf.id),
        keys_1.cacheKeys.adminStats(),
    ];
    if (turf.slug) {
        keys.push(keys_1.cacheKeys.turfDetail(turf.slug));
    }
    await Promise.all([
        (0, cache_1.cacheDel)(...keys),
        (0, cache_1.bumpCacheVersion)(keys_1.CACHE_NAMESPACES.TURFS_LIST),
    ]);
}
/**
 * Invalidates cached admin dashboard stats.
 */
async function invalidateAdminStats() {
    await (0, cache_1.cacheDel)(keys_1.cacheKeys.adminStats());
}
