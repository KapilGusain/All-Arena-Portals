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
export declare function checkOtpRateLimit(params: {
    scope: string;
    email: string;
    ip: string;
    cooldownSeconds: number;
    maxAttemptsPerDay: number;
}): Promise<OtpRateLimitCheckResult>;
/**
 * Records an OTP send attempt in Valkey (cooldown + 24h counter).
 */
export declare function recordOtpRateLimit(params: {
    scope: string;
    email: string;
    ip: string;
    cooldownSeconds: number;
}): Promise<boolean>;
