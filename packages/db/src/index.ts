import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

// Helper to find and read the authentic .env file directly from disk if not in process.env
function resolveFreshDatabaseUrl(): string {
  const directUrl = process.env.DB_URL || process.env.DATABASE_URL;
  if (directUrl && !directUrl.includes('aivencloud.com')) {
    return directUrl;
  }

  // Check current working directory .env
  const localEnv = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(localEnv)) {
    try {
      const parsed = dotenv.parse(fs.readFileSync(localEnv, 'utf-8'));
      const foundUrl = parsed.DB_URL || parsed.DATABASE_URL;
      if (foundUrl && !foundUrl.includes('aivencloud.com')) {
        return foundUrl;
      }
    } catch {
      // ignore read errors
    }
  }

  return '';
}

// 1. Resolve DB_URL (primary) and DATABASE_URL (secondary), avoiding any stale shell environment variables
let rawUrl = process.env.DB_URL || process.env.DATABASE_URL || '';
if (!rawUrl || rawUrl.includes('aivencloud.com')) {
  const freshUrl = resolveFreshDatabaseUrl();
  if (freshUrl) {
    rawUrl = freshUrl;
    process.env.DB_URL = freshUrl;
    process.env.DATABASE_URL = freshUrl;
    console.log('[db] Loaded authentic DB_URL from environment file.');
  }
}

if (!rawUrl || rawUrl.includes('aivencloud.com')) {
  throw new Error(
    '[db] DB_URL environment variable is missing or points to retired database. ' +
    'Please define DB_URL in your .env file.'
  );
}

// Keep both in sync for any tool expecting either variable name
process.env.DB_URL = rawUrl;
process.env.DATABASE_URL = rawUrl;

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
