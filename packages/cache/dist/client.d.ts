import Redis from 'ioredis';
export declare function recordValkeySuccess(): void;
export declare function recordValkeyFailure(reason?: string): void;
/**
 * Returns a shared Valkey (Redis-compatible) client, or null if VALKEY_URL is not configured
 * or the circuit breaker is open. Fails open so callers fall back to MySQL with zero delay.
 */
export declare function getValkeyClient(): Redis | null;
