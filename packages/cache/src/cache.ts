import { getValkeyClient } from './client';

function logCache(event: 'HIT' | 'MISS' | 'SET' | 'DEL' | 'BUMP', detail: string): void {
  if (process.env.CACHE_DEBUG === 'true') {
    console.log(`[VALKEY ${event}] ${detail}`);
  }
}

/**
 * Reads and JSON-parses a cached value. Returns null on miss or if Valkey is unavailable.
 */
export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getValkeyClient();
  if (!client) return null;

  try {
    const raw = await client.get(key);
    if (!raw) {
      logCache('MISS', key);
      return null;
    }
    logCache('HIT', key);
    return JSON.parse(raw) as T;
  } catch (err) {
    console.warn(`[VALKEY] cacheGet(${key}) failed:`, (err as Error).message);
    return null;
  }
}

/**
 * JSON-serializes and stores a value with a TTL in seconds. Fails open on error.
 */
export async function cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const client = getValkeyClient();
  if (!client) return;

  try {
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    logCache('SET', `${key} (ttl=${ttlSeconds}s)`);
  } catch (err) {
    console.warn(`[VALKEY] cacheSet(${key}) failed:`, (err as Error).message);
  }
}

/**
 * Reads multiple keys in a single round trip. Returns an array aligned with `keys`.
 */
export async function cacheMGet<T>(keys: string[]): Promise<(T | null)[]> {
  if (keys.length === 0) return [];
  const client = getValkeyClient();
  if (!client) return keys.map(() => null);

  try {
    const values = await client.mget(...keys);
    return values.map((raw) => {
      if (!raw) return null;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    });
  } catch (err) {
    console.warn('[VALKEY] cacheMGet failed:', (err as Error).message);
    return keys.map(() => null);
  }
}

/**
 * Writes multiple key/value pairs with individual TTLs using a single pipeline.
 */
export async function cacheMSet(
  entries: Array<{ key: string; value: unknown; ttlSeconds: number }>
): Promise<void> {
  if (entries.length === 0) return;
  const client = getValkeyClient();
  if (!client) return;

  try {
    const pipeline = client.pipeline();
    for (const entry of entries) {
      pipeline.set(entry.key, JSON.stringify(entry.value), 'EX', entry.ttlSeconds);
    }
    await pipeline.exec();
  } catch (err) {
    console.warn('[VALKEY] cacheMSet failed:', (err as Error).message);
  }
}

/**
 * Deletes one or more cache keys. Fails open on error.
 */
export async function cacheDel(...keys: string[]): Promise<void> {
  const validKeys = keys.filter(Boolean);
  if (validKeys.length === 0) return;
  const client = getValkeyClient();
  if (!client) return;

  try {
    await client.del(...validKeys);
  } catch (err) {
    console.warn('[VALKEY] cacheDel failed:', (err as Error).message);
  }
}

/**
 * Returns the current version token for a list namespace (defaults to "1").
 */
export async function getCacheVersion(namespace: string): Promise<string> {
  const client = getValkeyClient();
  if (!client) return '1';

  try {
    const ver = await client.get(`ver:${namespace}`);
    return ver || '1';
  } catch (err) {
    console.warn(`[VALKEY] getCacheVersion(${namespace}) failed:`, (err as Error).message);
    return '1';
  }
}

/**
 * Increments the version token for a list namespace so stale list entries are bypassed.
 */
export async function bumpCacheVersion(namespace: string): Promise<void> {
  const client = getValkeyClient();
  if (!client) return;

  try {
    await client.incr(`ver:${namespace}`);
    logCache('BUMP', namespace);
  } catch (err) {
    console.warn(`[VALKEY] bumpCacheVersion(${namespace}) failed:`, (err as Error).message);
  }
}

/**
 * Checks remaining TTL in seconds for a key. Returns null if Valkey is unavailable or key missing.
 */
export async function cacheTtl(key: string): Promise<number | null> {
  const client = getValkeyClient();
  if (!client) return null;

  try {
    const ttl = await client.ttl(key);
    return ttl > 0 ? ttl : null;
  } catch (err) {
    console.warn(`[VALKEY] cacheTtl(${key}) failed:`, (err as Error).message);
    return null;
  }
}

/**
 * Atomically increments a counter and sets its TTL on first increment.
 * Returns the new count, or null if Valkey is unavailable (so callers can fall back to DB).
 */
export async function cacheIncrWithTtl(key: string, ttlSeconds: number): Promise<number | null> {
  const client = getValkeyClient();
  if (!client) return null;

  try {
    const count = await client.incr(key);
    if (count === 1) {
      await client.expire(key, ttlSeconds);
    }
    return count;
  } catch (err) {
    console.warn(`[VALKEY] cacheIncrWithTtl(${key}) failed:`, (err as Error).message);
    return null;
  }
}

/**
 * Reads an integer counter from Valkey. Returns null if Valkey is unavailable.
 */
export async function cacheGetInt(key: string): Promise<number | null> {
  const client = getValkeyClient();
  if (!client) return null;

  try {
    const raw = await client.get(key);
    return raw ? parseInt(raw, 10) || 0 : 0;
  } catch (err) {
    console.warn(`[VALKEY] cacheGetInt(${key}) failed:`, (err as Error).message);
    return null;
  }
}
