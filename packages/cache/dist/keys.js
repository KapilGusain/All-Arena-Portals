"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cacheKeys = exports.CACHE_NAMESPACES = exports.CACHE_TTL = void 0;
exports.CACHE_TTL = {
    TURF_LIST: 600, // 10 minutes
    TURF_DETAIL: 600, // 10 minutes
    SLOTS: 60, // 1 minute ( invalidated immediately on writes)
    OWNER_BOOKINGS: 60, // 1 minute (invalidated immediately on booking mutations)
    ADMIN_STATS: 60, // 1 minute
    SESSION: 300, // 5 minutes
};
exports.CACHE_NAMESPACES = {
    TURFS_LIST: 'turfs_list',
    OWNER_BOOKINGS: 'owner_bookings',
};
exports.cacheKeys = {
    turfList(version, params) {
        const parts = [
            `v${version}`,
            `city=${params.city || '*'}`,
            `surface=${params.surface || '*'}`,
            `search=${params.search || '*'}`,
            `take=${params.take ?? 50}`,
            `cursor=${params.cursor || '*'}`,
        ];
        return `turf:list:${parts.join(':')}`;
    },
    turfDetail(idOrSlug) {
        return `turf:detail:${idOrSlug}`;
    },
    apiTurfList(version, params) {
        return `turf:api:list:v${version}:city=${params.city || '*'}:search=${params.search || '*'}`;
    },
    apiTurfDetail(id) {
        return `turf:api:detail:${id}`;
    },
    slots(turfId, date) {
        return `slots:${turfId}:${date}`;
    },
    ownerBookings(ownerId, version, params) {
        return `owner:bookings:v${version}:owner=${ownerId}:turf=${params.turfId || '*'}:status=${params.status || 'all'}`;
    },
    adminStats() {
        return 'admin:stats';
    },
    userSession(userId) {
        return `session:user:${userId}`;
    },
    ownerSession(ownerId) {
        return `session:owner:${ownerId}`;
    },
    otpCooldown(scope, identifier) {
        return `rate:otp:cd:${scope}:${identifier}`;
    },
    otpDailyCount(scope, identifier) {
        return `rate:otp:day:${scope}:${identifier}`;
    },
};
