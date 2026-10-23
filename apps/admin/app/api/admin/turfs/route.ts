import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateAdmin } from '@/lib/auth-guard';

// GET /api/admin/turfs?search=&city=&featured=
export async function GET(request: NextRequest) {
  const auth = await authenticateAdmin(request);
  if (!auth.success) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim() || '';
    const city = searchParams.get('city')?.trim() || '';
    const featured = searchParams.get('featured');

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

    const turfs = await prisma.turf.findMany({
      where,
      include: {
        owner: { select: { id: true, name: true, email: true, phone: true } },
        _count: { select: { bookings: true } },
      },
      orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
    });

    return NextResponse.json({
      turfs: turfs.map((t) => ({
        ...t,
        images: (() => { try { return JSON.parse(t.images); } catch { return []; } })(),
        sports: (() => { try { return JSON.parse(t.sports); } catch { return []; } })(),
        amenities: (() => { try { return JSON.parse(t.amenities); } catch { return []; } })(),
      })),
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
    const { turfId, featured, isActive, badge } = body;

    if (!turfId) return NextResponse.json({ error: 'turfId required' }, { status: 400 });

    const data: any = {};
    if (featured !== undefined) data.featured = featured;
    if (isActive !== undefined) data.isActive = isActive;
    if (badge !== undefined) data.badge = badge || null;

    const turf = await prisma.turf.update({ where: { id: turfId }, data });
    return NextResponse.json({ success: true, turf });
  } catch (err) {
    console.error('[PATCH /api/admin/turfs]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
