export declare const CACHE_TTL: {
    readonly TURF_LIST: 600;
    readonly TURF_DETAIL: 600;
    readonly SLOTS: 60;
    readonly OWNER_BOOKINGS: 60;
    readonly ADMIN_STATS: 60;
    readonly SESSION: 300;
};
export declare const CACHE_NAMESPACES: {
    readonly TURFS_LIST: "turfs_list";
    readonly OWNER_BOOKINGS: "owner_bookings";
};
export declare const cacheKeys: {
    turfList(version: string, params: {
        city?: string;
        surface?: string;
        search?: string;
        take?: number;
        cursor?: string;
    }): string;
    turfDetail(idOrSlug: string): string;
    apiTurfList(version: string, params: {
        city?: string;
        search?: string;
    }): string;
    apiTurfDetail(id: string): string;
    slots(turfId: string, date: string): string;
    ownerBookings(ownerId: string, version: string, params: {
        turfId?: string | null;
        status?: string | null;
    }): string;
    adminStats(): string;
    userSession(userId: string): string;
    ownerSession(ownerId: string): string;
    otpCooldown(scope: string, identifier: string): string;
    otpDailyCount(scope: string, identifier: string): string;
};
