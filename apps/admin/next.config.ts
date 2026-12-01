import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',
  serverExternalPackages: ['@prisma/client', '@turf/db', '@turf/cache', 'ioredis'],
};

export default nextConfig;
