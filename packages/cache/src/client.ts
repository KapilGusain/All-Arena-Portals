import Redis, { RedisOptions } from 'ioredis';

const globalForValkey = globalThis as unknown as {
  __turfValkeyClient?: Redis | null;
  __turfValkeyUrl?: string;
  __turfValkeyCircuitOpenUntil?: number;
  __turfValkeyFailures?: number;
  __turfValkeyLastWarnAt?: number;
};

const CIRCUIT_FAILURE_THRESHOLD = 2;
const CIRCUIT_COOLDOWN_MS = 15_000;

export function recordValkeySuccess(): void {
  globalForValkey.__turfValkeyFailures = 0;
  globalForValkey.__turfValkeyCircuitOpenUntil = 0;
}

export function recordValkeyFailure(reason?: string): void {
  const failures = (globalForValkey.__turfValkeyFailures ?? 0) + 1;
  globalForValkey.__turfValkeyFailures = failures;

  if (failures >= CIRCUIT_FAILURE_THRESHOLD) {
    const now = Date.now();
    const wasOpen = now < (globalForValkey.__turfValkeyCircuitOpenUntil ?? 0);
    globalForValkey.__turfValkeyCircuitOpenUntil = now + CIRCUIT_COOLDOWN_MS;

    if (!wasOpen && process.env.NODE_ENV !== 'test') {
      console.warn(
        `[VALKEY] Circuit opened for ${CIRCUIT_COOLDOWN_MS / 1000}s after ${failures} failures` +
          (reason ? ` (${reason})` : '')
      );
    }
  }
}

function buildRedisOptions(url: string): RedisOptions {
  const isTls = url.startsWith('rediss://');
  const caCert = process.env.VALKEY_CA_CERT?.trim();

  return {
    lazyConnect: true,
    connectTimeout: 3000,
    commandTimeout: 1500,
    maxRetriesPerRequest: 0,
    enableReadyCheck: true,
    keepAlive: 10000,
    retryStrategy(times) {
      return Math.min(times * 500, 15000);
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
 * Returns a shared Valkey (Redis-compatible) client, or null if VALKEY_URL is not configured
 * or the circuit breaker is open. Fails open so callers fall back to MySQL with zero delay.
 */
export function getValkeyClient(): Redis | null {
  const url = process.env.VALKEY_URL?.trim();
  if (!url) {
    return null;
  }

  if (Date.now() < (globalForValkey.__turfValkeyCircuitOpenUntil ?? 0)) {
    return null;
  }

  const existing = globalForValkey.__turfValkeyClient;
  if (existing && globalForValkey.__turfValkeyUrl === url) {
    if (existing.status === 'end') {
      globalForValkey.__turfValkeyClient = null;
    } else {
      return existing;
    }
  }

  const client = new Redis(url, buildRedisOptions(url));

  client.on('ready', () => {
    recordValkeySuccess();
  });

  client.on('error', (err) => {
    recordValkeyFailure(err.message);
    const now = Date.now();
    if (
      process.env.NODE_ENV !== 'test' &&
      now - (globalForValkey.__turfValkeyLastWarnAt ?? 0) > 5000
    ) {
      globalForValkey.__turfValkeyLastWarnAt = now;
      console.warn('[VALKEY] Connection/command error:', err.message);
    }
  });

  client.on('end', () => {
    if (globalForValkey.__turfValkeyClient === client) {
      globalForValkey.__turfValkeyClient = null;
    }
  });

  globalForValkey.__turfValkeyClient = client;
  globalForValkey.__turfValkeyUrl = url;
  return client;
}
