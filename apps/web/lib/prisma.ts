import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Prisma connection pool automatically via the DATABASE_URL.
 * tune pool size and timeout directly in the connection string:
 *
 *   DATABASE_URL="mysql://user:pass@host:port/db?ssl-mode=REQUIRED&connection_limit=10&pool_timeout=30"
 */
function createPrismaClient() {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

// Reuse the same instance across hot reloads in development
if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export default prisma;
