import { getValkeyClient } from './client';
import { cacheGetInt, cacheIncrWithTtl, cacheSet, cacheTtl } from './cache';
import { cacheKeys } from './keys';

export interface OtpRateLimitCheckResult {
  handledByCache: boolean;
  allowed?: boolean;
  retryAfter?: number;
  dailyLimitReached?: boolean;
  emailDailyCount?: number;
}

/**
 * Checks OTP cooldown and daily limits in Valkey if configured.
 * Returns { handledByCache: false } when Valkey is unconfigured/unavailable so callers fall back to DB.
 */
export async function checkOtpRateLimit(params: {
  scope: string;
  email: string;
  ip: string;
  cooldownSeconds: number;
  maxAttemptsPerDay: number;
}): Promise<OtpRateLimitCheckResult> {
  const client = getValkeyClient();
  if (!client) return { handledByCache: false };

  const { scope, email, ip, maxAttemptsPerDay } = params;

  const [emailCd, ipCd] = await Promise.all([
    cacheTtl(cacheKeys.otpCooldown(scope, `e:${email}`)),
    cacheTtl(cacheKeys.otpCooldown(scope, `ip:${ip}`)),
  ]);

  const waitSeconds = Math.max(emailCd ?? 0, ipCd ?? 0);
  if (waitSeconds > 0) {
    return {
      handledByCache: true,
      allowed: false,
      retryAfter: waitSeconds,
    };
  }

  const [emailDailyCount, ipDailyCount] = await Promise.all([
    cacheGetInt(cacheKeys.otpDailyCount(scope, `e:${email}`)),
    cacheGetInt(cacheKeys.otpDailyCount(scope, `ip:${ip}`)),
  ]);

  if (emailDailyCount === null || ipDailyCount === null) {
    return { handledByCache: false };
  }

  if (emailDailyCount > maxAttemptsPerDay || ipDailyCount > maxAttemptsPerDay) {
    return {
      handledByCache: true,
      allowed: false,
      dailyLimitReached: true,
      emailDailyCount,
    };
  }

  return {
    handledByCache: true,
    allowed: true,
    emailDailyCount,
  };
}

/**
 * Records an OTP send attempt in Valkey (cooldown + 24h counter).
 */
export async function recordOtpRateLimit(params: {
  scope: string;
  email: string;
  ip: string;
  cooldownSeconds: number;
}): Promise<boolean> {
  const client = getValkeyClient();
  if (!client) return false;

  const { scope, email, ip, cooldownSeconds } = params;
  const ONE_DAY_SECONDS = 24 * 60 * 60;

  await Promise.all([
    cacheSet(cacheKeys.otpCooldown(scope, `e:${email}`), 1, cooldownSeconds),
    cacheSet(cacheKeys.otpCooldown(scope, `ip:${ip}`), 1, cooldownSeconds),
    cacheIncrWithTtl(cacheKeys.otpDailyCount(scope, `e:${email}`), ONE_DAY_SECONDS),
    cacheIncrWithTtl(cacheKeys.otpDailyCount(scope, `ip:${ip}`), ONE_DAY_SECONDS),
  ]);

  return true;
}
