import { PrismaClient } from '@prisma/client';
import { withAccelerate } from '@prisma/extension-accelerate';

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

function createPrismaClient() {
  /**
   * Prisma Accelerate integration:
   * - When PRISMA_ACCELERATE_URL is set → uses Prisma Accelerate for global
   *   connection pooling and optional query result caching.
   * - Falls back to direct DATABASE_URL otherwise (e.g. local dev without Accelerate).
   *
   * To use caching on a specific query, pass `cacheStrategy` to findMany/findUnique:
   *   await prisma.turf.findMany({ cacheStrategy: { ttl: 60, swr: 30 } })
   *   - ttl: seconds the cached result stays fresh
   *   - swr: serve stale while revalidating in background
   *
   * The `withAccelerate()` extension is always attached — it's a no-op when
   * Accelerate is not configured, so it is safe to leave on in all environments.
   */
  const url = process.env.PRISMA_ACCELERATE_URL?.trim() || process.env.DATABASE_URL;

  return new PrismaClient({
    datasourceUrl: url,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  }).$extends(withAccelerate());
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export default prisma;
