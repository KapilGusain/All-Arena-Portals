import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// POST /api/admin/cleanup — purges expired OTP and rate limit records
// Should be called by a cron job daily
export async function POST(request: NextRequest) {
  const secret = request.headers.get('x-cleanup-secret');
  const expectedSecret = process.env.INTERNAL_BROADCAST_SECRET || process.env.JWT_SECRET;
  if (!secret || !expectedSecret || secret !== expectedSecret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago

  const [deletedOtps, deletedRateLimits] = await Promise.all([
    prisma.emailOtp.deleteMany({
      where: {
        OR: [
          { verified: true, createdAt: { lt: cutoff } },
          { expiresAt: { lt: cutoff } },
        ]
      },
    }),
    prisma.otpRateLimit.deleteMany({
      where: { createdAt: { lt: cutoff } },
    }),
  ]);

  return NextResponse.json({
    success: true,
    deletedOtps: deletedOtps.count,
    deletedRateLimits: deletedRateLimits.count,
  });
}
