import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateAdmin } from '@/lib/auth-guard';
import {
  CACHE_NAMESPACES,
  bumpCacheVersion,
  cacheDel,
  cacheKeys,
  invalidateAdminStats,
} from '@turf/cache';

// GET /api/admin/owners?status=PENDING|APPROVED|REJECTED
export async function GET(request: NextRequest) {
  const auth = await authenticateAdmin(request);
  if (!auth.success) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || '';
    const search = searchParams.get('search')?.trim() || '';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '100', 10) || 100));

    const where: any = {};
    if (status && ['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
      if (status === 'PENDING') {
        // Pending queue is strictly for owners who have an arena awaiting review
        where.turfs = { some: { approvalStatus: 'PENDING_REVIEW' } };
      } else {
        where.status = status;
      }
    }
    if (search) {
      where.AND = [
        ...(where.OR ? [{ OR: where.OR }] : []),
        {
          OR: [
            { name: { contains: search } },
            { email: { contains: search } },
            { phone: { contains: search } },
          ],
        },
      ];
      delete where.OR;
    }

    const [owners, total] = await Promise.all([
      prisma.owner.findMany({
        where,
        include: {
          turfs: {
            select: {
              id: true,
              name: true,
              city: true,
              location: true,
              pricePerHour: true,
              approvalStatus: true,
              isActive: true,
              featured: true,
              _count: { select: { bookings: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.owner.count({ where }),
    ]);

    return NextResponse.json({
      owners,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error('[GET /api/admin/owners]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH /api/admin/owners — approve/reject owner
export async function PATCH(request: NextRequest) {
  const auth = await authenticateAdmin(request);
  if (!auth.success) return auth.response;

  try {
    const { ownerId, status } = await request.json();
    if (!ownerId || !['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }
    const owner = await prisma.owner.update({
      where: { id: ownerId },
      data: { status },
    });

    // Keep owner's turfs in sync when approving/rejecting from owner actions
    if (status === 'APPROVED') {
      await prisma.turf.updateMany({
        where: { ownerId, approvalStatus: { not: 'APPROVED' } },
        data: { approvalStatus: 'APPROVED', isActive: true },
      });
    } else if (status === 'REJECTED') {
      await prisma.turf.updateMany({
        where: { ownerId, approvalStatus: 'PENDING_REVIEW' },
        data: { approvalStatus: 'REJECTED', isActive: false },
      });
    }

    await Promise.all([
      invalidateAdminStats(),
      cacheDel(cacheKeys.ownerSession(ownerId)),
      ...(status === 'APPROVED' || status === 'REJECTED'
        ? [bumpCacheVersion(CACHE_NAMESPACES.TURFS_LIST)]
        : []),
    ]);

    return NextResponse.json({ success: true, owner });
  } catch (err) {
    console.error('[PATCH /api/admin/owners]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
