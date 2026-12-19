"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkOtpRateLimit = checkOtpRateLimit;
exports.recordOtpRateLimit = recordOtpRateLimit;
const client_1 = require("./client");
const cache_1 = require("./cache");
const keys_1 = require("./keys");
/**
 * Checks OTP cooldown and daily limits in Valkey if configured.
 * Returns { handledByCache: false } when Valkey is unconfigured/unavailable so callers fall back to DB.
 */
async function checkOtpRateLimit(params) {
    const client = (0, client_1.getValkeyClient)();
    if (!client)
        return { handledByCache: false };
    const { scope, email, ip, maxAttemptsPerDay } = params;
    const [emailCd, ipCd] = await Promise.all([
        (0, cache_1.cacheTtl)(keys_1.cacheKeys.otpCooldown(scope, `e:${email}`)),
        (0, cache_1.cacheTtl)(keys_1.cacheKeys.otpCooldown(scope, `ip:${ip}`)),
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
        (0, cache_1.cacheGetInt)(keys_1.cacheKeys.otpDailyCount(scope, `e:${email}`)),
        (0, cache_1.cacheGetInt)(keys_1.cacheKeys.otpDailyCount(scope, `ip:${ip}`)),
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
async function recordOtpRateLimit(params) {
    const client = (0, client_1.getValkeyClient)();
    if (!client)
        return false;
    const { scope, email, ip, cooldownSeconds } = params;
    const ONE_DAY_SECONDS = 24 * 60 * 60;
    await Promise.all([
        (0, cache_1.cacheSet)(keys_1.cacheKeys.otpCooldown(scope, `e:${email}`), 1, cooldownSeconds),
        (0, cache_1.cacheSet)(keys_1.cacheKeys.otpCooldown(scope, `ip:${ip}`), 1, cooldownSeconds),
        (0, cache_1.cacheIncrWithTtl)(keys_1.cacheKeys.otpDailyCount(scope, `e:${email}`), ONE_DAY_SECONDS),
        (0, cache_1.cacheIncrWithTtl)(keys_1.cacheKeys.otpDailyCount(scope, `ip:${ip}`), ONE_DAY_SECONDS),
    ]);
    return true;
}
