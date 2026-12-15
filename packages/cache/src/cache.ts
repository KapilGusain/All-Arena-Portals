import { getValkeyClient, recordValkeyFailure, recordValkeySuccess } from './client';
import type Redis from 'ioredis';

const VERSION_L1_TTL_MS = 5_000;
const globalForCacheL1 = globalThis as unknown as {
  __turfVersionL1?: Map<string, { value: string; expiresAt: number }>;
};

function getVersionL1Map(): Map<string, { value: string; expiresAt: number }> {
  if (!globalForCacheL1.__turfVersionL1) {
    globalForCacheL1.__turfVersionL1 = new Map();
  }
  return globalForCacheL1.__turfVersionL1;
}

function getReadyClient(): Redis | null {
  const client = getValkeyClient();
  if (!client) return null;
  // Do not enqueue commands if the socket is mid-reconnect or closed; fail open in 0ms
  if (
    client.status === 'reconnecting' ||
    client.status === 'connecting' ||
    client.status === 'close' ||
    client.status === 'end'
  ) {
    return null;
  }
  return client;
}

function logCache(event: 'HIT' | 'MISS' | 'SET' | 'DEL' | 'BUMP', detail: string): void {
  if (process.env.CACHE_DEBUG === 'true') {
    console.log(`[VALKEY ${event}] ${detail}`);
  }
}

/**
 * Reads and JSON-parses a cached value. Returns null on miss or if Valkey is unavailable.
 */
export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getReadyClient();
  if (!client) return null;

  try {
    const raw = await client.get(key);
    recordValkeySuccess();
    if (!raw) {
      logCache('MISS', key);
      return null;
    }
    logCache('HIT', key);
    return JSON.parse(raw) as T;
  } catch (err) {
    const msg = (err as Error).message;
    recordValkeyFailure(msg);
    console.warn(`[VALKEY] cacheGet(${key}) failed:`, msg);
    return null;
  }
}

/**
 * JSON-serializes and stores a value with a TTL in seconds. Fails open on error.
 */
export async function cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const client = getReadyClient();
  if (!client) return;

  try {
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    recordValkeySuccess();
    logCache('SET', `${key} (ttl=${ttlSeconds}s)`);
  } catch (err) {
    const msg = (err as Error).message;
    recordValkeyFailure(msg);
    console.warn(`[VALKEY] cacheSet(${key}) failed:`, msg);
  }
}

/**
 * Reads multiple keys in a single round trip. Returns an array aligned with `keys`.
 */
export async function cacheMGet<T>(keys: string[]): Promise<(T | null)[]> {
  if (keys.length === 0) return [];
  const client = getReadyClient();
  if (!client) return keys.map(() => null);

  try {
    const values = await client.mget(...keys);
    recordValkeySuccess();
    return values.map((raw) => {
      if (!raw) return null;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    });
  } catch (err) {
    const msg = (err as Error).message;
    recordValkeyFailure(msg);
    console.warn('[VALKEY] cacheMGet failed:', msg);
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
  const client = getReadyClient();
  if (!client) return;

  try {
    const pipeline = client.pipeline();
    for (const entry of entries) {
      pipeline.set(entry.key, JSON.stringify(entry.value), 'EX', entry.ttlSeconds);
    }
    await pipeline.exec();
    recordValkeySuccess();
  } catch (err) {
    const msg = (err as Error).message;
    recordValkeyFailure(msg);
    console.warn('[VALKEY] cacheMSet failed:', msg);
  }
}

/**
 * Deletes one or more cache keys. Fails open on error.
 */
export async function cacheDel(...keys: string[]): Promise<void> {
  const validKeys = keys.filter(Boolean);
  if (validKeys.length === 0) return;
  const client = getReadyClient();
  if (!client) return;

  try {
    await client.del(...validKeys);
    recordValkeySuccess();
  } catch (err) {
    const msg = (err as Error).message;
    recordValkeyFailure(msg);
    console.warn('[VALKEY] cacheDel failed:', msg);
  }
}

/**
 * Returns the current version token for a list namespace (defaults to "1").
 * Uses a short 5s L1 in-process cache to avoid a redundant Valkey RTT on every list request.
 */
export async function getCacheVersion(namespace: string): Promise<string> {
  const l1 = getVersionL1Map();
  const hit = l1.get(namespace);
  const now = Date.now();
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }

  const client = getReadyClient();
  if (!client) return hit?.value || '1';

  try {
    const ver = (await client.get(`ver:${namespace}`)) || '1';
    recordValkeySuccess();
    l1.set(namespace, { value: ver, expiresAt: now + VERSION_L1_TTL_MS });
    return ver;
  } catch (err) {
    const msg = (err as Error).message;
    recordValkeyFailure(msg);
    console.warn(`[VALKEY] getCacheVersion(${namespace}) failed:`, msg);
    return hit?.value || '1';
  }
}

/**
 * Increments the version token for a list namespace so stale list entries are bypassed.
 */
export async function bumpCacheVersion(namespace: string): Promise<void> {
  getVersionL1Map().delete(namespace);
  const client = getReadyClient();
  if (!client) return;

  try {
    const nextVer = await client.incr(`ver:${namespace}`);
    recordValkeySuccess();
    getVersionL1Map().set(namespace, {
      value: String(nextVer),
      expiresAt: Date.now() + VERSION_L1_TTL_MS,
    });
    logCache('BUMP', namespace);
  } catch (err) {
    const msg = (err as Error).message;
    recordValkeyFailure(msg);
    console.warn(`[VALKEY] bumpCacheVersion(${namespace}) failed:`, msg);
  }
}

/**
 * Checks remaining TTL in seconds for a key. Returns null if Valkey is unavailable or key missing.
 */
export async function cacheTtl(key: string): Promise<number | null> {
  const client = getReadyClient();
  if (!client) return null;

  try {
    const ttl = await client.ttl(key);
    recordValkeySuccess();
    return ttl > 0 ? ttl : null;
  } catch (err) {
    const msg = (err as Error).message;
    recordValkeyFailure(msg);
    console.warn(`[VALKEY] cacheTtl(${key}) failed:`, msg);
    return null;
  }
}

/**
 * Atomically increments a counter and sets its TTL on first increment.
 * Returns the new count, or null if Valkey is unavailable (so callers can fall back to DB).
 */
export async function cacheIncrWithTtl(key: string, ttlSeconds: number): Promise<number | null> {
  const client = getReadyClient();
  if (!client) return null;

  try {
    const count = await client.incr(key);
    if (count === 1) {
      await client.expire(key, ttlSeconds);
    }
    recordValkeySuccess();
    return count;
  } catch (err) {
    const msg = (err as Error).message;
    recordValkeyFailure(msg);
    console.warn(`[VALKEY] cacheIncrWithTtl(${key}) failed:`, msg);
    return null;
  }
}

/**
 * Reads an integer counter from Valkey. Returns null if Valkey is unavailable.
 */
export async function cacheGetInt(key: string): Promise<number | null> {
  const client = getReadyClient();
  if (!client) return null;

  try {
    const raw = await client.get(key);
    recordValkeySuccess();
    return raw ? parseInt(raw, 10) || 0 : 0;
  } catch (err) {
    const msg = (err as Error).message;
    recordValkeyFailure(msg);
    console.warn(`[VALKEY] cacheGetInt(${key}) failed:`, msg);
    return null;
  }
}
