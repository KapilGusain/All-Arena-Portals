import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Prisma Client with built-in connection pooling.
 *
 * Pool settings are configured via DATABASE_URL query parameters:
 *   ?connection_limit=10&pool_timeout=30
 *
 * See: https://www.prisma.io/docs/orm/reference/connection-urls#mysql
 */
function createPrismaClient() {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export default prisma;
