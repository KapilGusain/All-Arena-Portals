import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

// Helper to find and read the authentic .env file directly from disk if not in process.env
function resolveFreshDatabaseUrl(): string {
  const directUrl = process.env.DB_URL;
  if (directUrl && !directUrl.includes('aivencloud.com')) {
    return directUrl;
  }

  // Check current working directory .env
  const localEnv = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(localEnv)) {
    try {
      const parsed = dotenv.parse(fs.readFileSync(localEnv, 'utf-8'));
      const foundUrl = parsed.DB_URL;
      if (foundUrl && !foundUrl.includes('aivencloud.com')) {
        return foundUrl;
      }
    } catch {
      // ignore read errors
    }
  }

  // Fallback: check root repository .env
  const rootEnv = path.resolve(__dirname, '../../../.env');
  if (fs.existsSync(rootEnv)) {
    try {
      const parsed = dotenv.parse(fs.readFileSync(rootEnv, 'utf-8'));
      const foundUrl = parsed.DB_URL;
      if (foundUrl && !foundUrl.includes('aivencloud.com')) {
        return foundUrl;
      }
    } catch {
      // ignore read errors
    }
  }

  return '';
}

// Helper to ensure critical TiDB Cloud parameters (connect_timeout, pool_timeout, sslaccept, connection_limit) are present
function normalizeDatabaseUrl(url: string): string {
  if (!url) return url;
  const connLimit = process.env.DB_CONNECTION_LIMIT || '5';
  try {
    const parsed = new URL(url);
    if (!parsed.searchParams.has('connect_timeout')) {
      parsed.searchParams.set('connect_timeout', '30');
    }
    if (!parsed.searchParams.has('pool_timeout')) {
      parsed.searchParams.set('pool_timeout', '30');
    }
    if (!parsed.searchParams.has('sslaccept')) {
      parsed.searchParams.set('sslaccept', 'strict');
    }
    if (!parsed.searchParams.has('connection_limit')) {
      parsed.searchParams.set('connection_limit', connLimit);
    }
    return parsed.toString();
  } catch {
    let mod = url;
    if (!mod.includes('connect_timeout=')) {
      mod += (mod.includes('?') ? '&' : '?') + 'connect_timeout=30';
    }
    if (!mod.includes('pool_timeout=')) {
      mod += (mod.includes('?') ? '&' : '?') + 'pool_timeout=30';
    }
    if (!mod.includes('sslaccept=')) {
      mod += (mod.includes('?') ? '&' : '?') + 'sslaccept=strict';
    }
    if (!mod.includes('connection_limit=')) {
      mod += (mod.includes('?') ? '&' : '?') + `connection_limit=${connLimit}`;
    }
    return mod;
  }
}

// 1. Resolve DB_URL, avoiding any stale shell environment variables
let rawUrl = process.env.DB_URL || '';
if (!rawUrl || rawUrl.includes('aivencloud.com')) {
  const freshUrl = resolveFreshDatabaseUrl();
  if (freshUrl) {
    rawUrl = freshUrl;
    console.log('[db] Loaded authentic DB_URL from environment file.');
  }
}

if (!rawUrl || rawUrl.includes('aivencloud.com')) {
  throw new Error(
    '[db] DB_URL environment variable is missing or points to retired database. ' +
    'Please define DB_URL in your .env file.'
  );
}

// Normalize with reliable timeouts for TiDB Cloud
rawUrl = normalizeDatabaseUrl(rawUrl);

process.env.DB_URL = rawUrl;

const DB_URL = rawUrl;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaUrl: string | undefined;
};

// Invalidate the singleton if the URL changed or was previously connected to Aiven
if (globalForPrisma.prisma && (globalForPrisma.prismaUrl !== DB_URL || globalForPrisma.prismaUrl?.includes('aivencloud.com'))) {
  globalForPrisma.prisma.$disconnect().catch(() => {});
  globalForPrisma.prisma = undefined;
  globalForPrisma.prismaUrl = undefined;
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: DB_URL,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaUrl = DB_URL;
}

export * from '@prisma/client';

export default prisma;
