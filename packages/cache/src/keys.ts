export const CACHE_TTL = {
  TURF_LIST: 600, // 10 minutes
  TURF_DETAIL: 600, // 10 minutes
  SLOTS: 60, // 1 minute ( invalidated immediately on writes)
  ADMIN_STATS: 60, // 1 minute
  SESSION: 300, // 5 minutes
} as const;

export const CACHE_NAMESPACES = {
  TURFS_LIST: 'turfs_list',
} as const;

export const cacheKeys = {
  turfList(
    version: string,
    params: { city?: string; surface?: string; search?: string; take?: number; cursor?: string }
  ): string {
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

  turfDetail(idOrSlug: string): string {
    return `turf:detail:${idOrSlug}`;
  },

  apiTurfList(version: string, params: { city?: string; search?: string }): string {
    return `turf:api:list:v${version}:city=${params.city || '*'}:search=${params.search || '*'}`;
  },

  apiTurfDetail(id: string): string {
    return `turf:api:detail:${id}`;
  },

  slots(turfId: string, date: string): string {
    return `slots:${turfId}:${date}`;
  },

  adminStats(): string {
    return 'admin:stats';
  },

  userSession(userId: string): string {
    return `session:user:${userId}`;
  },

  ownerSession(ownerId: string): string {
    return `session:owner:${ownerId}`;
  },

  otpCooldown(scope: string, identifier: string): string {
    return `rate:otp:cd:${scope}:${identifier}`;
  },

  otpDailyCount(scope: string, identifier: string): string {
    return `rate:otp:day:${scope}:${identifier}`;
  },
};
