import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import path from 'path';

// Guarantee DATABASE_URL is loaded even if the importing module didn't run dotenv yet.
// Next.js loads .env automatically for server routes, but express/tsx-based apps need this.
if (!process.env.DATABASE_URL) {
  dotenv.config();
  if (!process.env.DATABASE_URL) {
    dotenv.config({ path: path.resolve(process.cwd(), '.env') });
    dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
    dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
  }
}

// Safety: reject the connection string if it's the old Aiven URL — prevents
// stale Turbopack cache or globalThis from silently using the wrong database.
const DATABASE_URL = process.env.DATABASE_URL ?? '';
if (DATABASE_URL.includes('aivencloud.com')) {
  throw new Error(
    '[db] DATABASE_URL still points to Aiven (aivencloud.com). ' +
    'Update your .env files and delete .next cache, then restart the server.'
  );
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaUrl: string | undefined;
};

// Invalidate the singleton if the URL changed between hot reloads.
// This handles the case where Turbopack restores a stale cached module.
if (globalForPrisma.prisma && globalForPrisma.prismaUrl !== DATABASE_URL) {
  globalForPrisma.prisma.$disconnect().catch(() => {});
  globalForPrisma.prisma = undefined;
  globalForPrisma.prismaUrl = undefined;
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: DATABASE_URL,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaUrl = DATABASE_URL;
}

export * from '@prisma/client';
export default prisma;
