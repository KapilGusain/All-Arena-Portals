/**
 * Reads and JSON-parses a cached value. Returns null on miss or if Valkey is unavailable.
 */
export declare function cacheGet<T>(key: string): Promise<T | null>;
/**
 * JSON-serializes and stores a value with a TTL in seconds. Fails open on error.
 */
export declare function cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void>;
/**
 * Reads multiple keys in a single round trip. Returns an array aligned with `keys`.
 */
export declare function cacheMGet<T>(keys: string[]): Promise<(T | null)[]>;
/**
 * Writes multiple key/value pairs with individual TTLs using a single pipeline.
 */
export declare function cacheMSet(entries: Array<{
    key: string;
    value: unknown;
    ttlSeconds: number;
}>): Promise<void>;
/**
 * Deletes one or more cache keys. Fails open on error.
 */
export declare function cacheDel(...keys: string[]): Promise<void>;
/**
 * Returns the current version token for a list namespace (defaults to "1").
 * Uses a short 5s L1 in-process cache to avoid a redundant Valkey RTT on every list request.
 */
export declare function getCacheVersion(namespace: string): Promise<string>;
/**
 * Increments the version token for a list namespace so stale list entries are bypassed.
 */
export declare function bumpCacheVersion(namespace: string): Promise<void>;
/**
 * Checks remaining TTL in seconds for a key. Returns null if Valkey is unavailable or key missing.
 */
export declare function cacheTtl(key: string): Promise<number | null>;
/**
 * Atomically increments a counter and sets its TTL on first increment.
 * Returns the new count, or null if Valkey is unavailable (so callers can fall back to DB).
 */
export declare function cacheIncrWithTtl(key: string, ttlSeconds: number): Promise<number | null>;
/**
 * Reads an integer counter from Valkey. Returns null if Valkey is unavailable.
 */
export declare function cacheGetInt(key: string): Promise<number | null>;
