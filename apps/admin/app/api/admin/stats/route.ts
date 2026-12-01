import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateAdmin } from '@/lib/auth-guard';
import { CACHE_TTL, cacheGet, cacheKeys, cacheSet } from '@turf/cache';

// GET /api/admin/stats — platform overview numbers
export async function GET(request: NextRequest) {
  const auth = await authenticateAdmin(request);
  if (!auth.success) return auth.response;

  try {
    const cacheKey = cacheKeys.adminStats();
    const cached = await cacheGet<Record<string, unknown>>(cacheKey);
    if (cached) {
      return NextResponse.json({
        ...cached,
        emailConfigured: !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
      });
    }

    const [totalTurfs, activeTurfs, totalOwners, pendingOwners, totalUsers, bookingStats] =
      await Promise.all([
        prisma.turf.count(),
        prisma.turf.count({ where: { isActive: true } }),
        prisma.owner.count(),
        prisma.owner.count({
          where: {
            OR: [
              { status: 'PENDING' },
              { turfs: { some: { approvalStatus: 'PENDING_REVIEW' } } },
            ],
          },
        }),
        prisma.user.count(),
        prisma.booking.aggregate({
          _count: { id: true },
          _sum: { totalAmount: true },
          where: { status: { in: ['CONFIRMED', 'COMPLETED'] } },
        }),
      ]);

    const totalBookings = bookingStats._count.id;
    const totalRevenue = bookingStats._sum.totalAmount ?? 0;

    // Last 7 days bookings
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentBookings = await prisma.booking.count({
      where: { createdAt: { gte: sevenDaysAgo }, status: { in: ['CONFIRMED', 'COMPLETED'] } },
    });

    const stats = {
      totalTurfs,
      activeTurfs,
      totalOwners,
      pendingOwners,
      totalBookings,
      totalUsers,
      totalRevenue,
      recentBookings,
    };

    await cacheSet(cacheKey, stats, CACHE_TTL.ADMIN_STATS);

    return NextResponse.json({
      ...stats,
      emailConfigured: !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
    });
  } catch (err) {
    console.error('[GET /api/admin/stats]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
