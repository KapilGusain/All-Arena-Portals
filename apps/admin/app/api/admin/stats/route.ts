import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateAdmin } from '@/lib/auth-guard';

// GET /api/admin/stats — platform overview numbers
export async function GET(request: NextRequest) {
  const auth = await authenticateAdmin(request);
  if (!auth.success) return auth.response;

  try {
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

    return NextResponse.json({
      totalTurfs,
      activeTurfs,
      totalOwners,
      pendingOwners,
      totalBookings,
      totalUsers,
      totalRevenue,
      recentBookings,
      emailConfigured: !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
    });
  } catch (err) {
    console.error('[GET /api/admin/stats]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
