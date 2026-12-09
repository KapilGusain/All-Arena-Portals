import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateAdmin } from '@/lib/auth-guard';
import { cacheDel, cacheKeys, invalidateTurfCache } from '@turf/cache';

// GET /api/admin/turfs?search=&city=&featured=&approvalStatus=
export async function GET(request: NextRequest) {
  const auth = await authenticateAdmin(request);
  if (!auth.success) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim() || '';
    const city = searchParams.get('city')?.trim() || '';
    const featured = searchParams.get('featured');
    const approvalStatus = searchParams.get('approvalStatus');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '100', 10) || 100));

    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { city: { contains: search } },
        { location: { contains: search } },
      ];
    }
    if (city) where.city = { contains: city };
    if (featured === 'true') where.featured = true;
    if (approvalStatus) where.approvalStatus = approvalStatus;

    const [turfs, total] = await Promise.all([
      prisma.turf.findMany({
        where,
        include: {
          owner: { select: { id: true, name: true, email: true, phone: true } },
          _count: { select: { bookings: true } },
        },
        orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.turf.count({ where }),
    ]);

    return NextResponse.json({
      turfs: turfs.map((t) => ({
        ...t,
        images: (() => { try { return JSON.parse(t.images); } catch { return []; } })(),
        sports: (() => { try { return JSON.parse(t.sports); } catch { return []; } })(),
        amenities: (() => { try { return JSON.parse(t.amenities); } catch { return []; } })(),
      })),
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error('[GET /api/admin/turfs]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH /api/admin/turfs — toggle featured/active
export async function PATCH(request: NextRequest) {
  const auth = await authenticateAdmin(request);
  if (!auth.success) return auth.response;

  try {
    const body = await request.json();
    const { turfId, featured, isActive, badge, approvalStatus } = body;

    if (!turfId) return NextResponse.json({ error: 'turfId required' }, { status: 400 });

    const data: any = {};
    if (featured !== undefined) data.featured = featured;
    if (isActive !== undefined) data.isActive = isActive;
    if (badge !== undefined) data.badge = badge || null;
    if (approvalStatus !== undefined) {
      if (!['PENDING_REVIEW', 'APPROVED', 'REJECTED'].includes(approvalStatus)) {
        return NextResponse.json({ error: 'Invalid approvalStatus' }, { status: 400 });
      }
      data.approvalStatus = approvalStatus;
      // When approving, also activate the turf
      if (approvalStatus === 'APPROVED') data.isActive = true;
      // When rejecting, deactivate the turf
      if (approvalStatus === 'REJECTED') data.isActive = false;
    }

    const turf = await prisma.turf.update({ where: { id: turfId }, data });

    // Ensure owner account is active when an arena is approved;
    // do not reject the owner account if a single arena submission is rejected.
    if (approvalStatus === 'APPROVED' && turf.ownerId) {
      await prisma.owner.update({
        where: { id: turf.ownerId },
        data: { status: 'APPROVED' },
      });
    }

    await Promise.all([
      invalidateTurfCache(turf),
      ...(turf.ownerId ? [cacheDel(cacheKeys.ownerSession(turf.ownerId))] : []),
    ]);

    return NextResponse.json({ success: true, turf });
  } catch (err) {
    console.error('[PATCH /api/admin/turfs]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
