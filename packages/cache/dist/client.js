"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordValkeySuccess = recordValkeySuccess;
exports.recordValkeyFailure = recordValkeyFailure;
exports.getValkeyClient = getValkeyClient;
const ioredis_1 = __importDefault(require("ioredis"));
const globalForValkey = globalThis;
const CIRCUIT_FAILURE_THRESHOLD = 2;
const CIRCUIT_COOLDOWN_MS = 10_000;
function recordValkeySuccess() {
    globalForValkey.__turfValkeyFailures = 0;
    globalForValkey.__turfValkeyCircuitOpenUntil = 0;
}
function recordValkeyFailure(reason) {
    const failures = (globalForValkey.__turfValkeyFailures ?? 0) + 1;
    globalForValkey.__turfValkeyFailures = failures;
    if (failures >= CIRCUIT_FAILURE_THRESHOLD) {
        const now = Date.now();
        const wasOpen = now < (globalForValkey.__turfValkeyCircuitOpenUntil ?? 0);
        globalForValkey.__turfValkeyCircuitOpenUntil = now + CIRCUIT_COOLDOWN_MS;
        if (!wasOpen && process.env.NODE_ENV !== 'test') {
            console.warn(`[VALKEY] Circuit opened for ${CIRCUIT_COOLDOWN_MS / 1000}s after ${failures} failures` +
                (reason ? ` (${reason})` : ''));
        }
    }
}
function buildRedisOptions(url) {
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
            return Math.min(times * 500, 10000);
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
function getValkeyClient() {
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
        }
        else {
            return existing;
        }
    }
    const client = new ioredis_1.default(url, buildRedisOptions(url));
    client.on('ready', () => {
        recordValkeySuccess();
    });
    client.on('error', (err) => {
        recordValkeyFailure(err.message);
        const now = Date.now();
        if (process.env.NODE_ENV !== 'test' &&
            now - (globalForValkey.__turfValkeyLastWarnAt ?? 0) > 5000) {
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
