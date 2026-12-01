import Redis, { RedisOptions } from 'ioredis';

const globalForValkey = globalThis as unknown as {
  __turfValkeyClient?: Redis | null;
  __turfValkeyUrl?: string;
};

function buildRedisOptions(url: string): RedisOptions {
  const isTls = url.startsWith('rediss://');
  const caCert = process.env.VALKEY_CA_CERT?.trim();

  return {
    lazyConnect: true,
    connectTimeout: 2000,
    commandTimeout: 1000,
    maxRetriesPerRequest: 1,
    enableReadyCheck: true,
    retryStrategy(times) {
      if (times > 5) return null;
      return Math.min(times * 200, 2000);
    },
    ...(isTls
      ? {
          tls: {
            rejectUnauthorized: process.env.VALKEY_TLS_REJECT_UNAUTHORIZED !== 'false',
            ...(caCert ? { ca: caCert.replace(/\\n/g, '\n') } : {}),
          },
        }
      : {}),
  };
}

/**
 * Returns a shared Valkey (Redis-compatible) client, or null if VALKEY_URL is not configured.
 * Fails open so callers automatically fall back to MySQL when Valkey is unconfigured or offline.
 */
export function getValkeyClient(): Redis | null {
  const url = process.env.VALKEY_URL?.trim();
  if (!url) {
    return null;
  }

  if (globalForValkey.__turfValkeyClient && globalForValkey.__turfValkeyUrl === url) {
    return globalForValkey.__turfValkeyClient;
  }

  const client = new Redis(url, buildRedisOptions(url));

  client.on('error', (err) => {
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[VALKEY] Connection/command error:', err.message);
    }
  });

  globalForValkey.__turfValkeyClient = client;
  globalForValkey.__turfValkeyUrl = url;
  return client;
}
