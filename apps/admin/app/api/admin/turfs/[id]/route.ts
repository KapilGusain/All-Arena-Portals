import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateAdmin } from '@/lib/auth-guard';

// GET /api/admin/turfs/[id] — full turf details + its bookings
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateAdmin(req);
  if (!auth.success) return auth.response;

  try {
    const { id } = await params;

    const [turf, bookings] = await Promise.all([
      prisma.turf.findUnique({
        where: { id },
        include: {
          owner: { select: { id: true, name: true, email: true, phone: true } },
          _count: { select: { bookings: true, blockedSlots: true } },
        },
      }),
      prisma.booking.findMany({
        where: { turfId: id },
        include: { user: { select: { name: true, email: true, phone: true } } },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);

    if (!turf) return NextResponse.json({ error: 'Turf not found' }, { status: 404 });

    return NextResponse.json({
      turf: {
        ...turf,
        images: (() => { try { return JSON.parse(turf.images); } catch { return []; } })(),
        sports: (() => { try { return JSON.parse(turf.sports); } catch { return []; } })(),
        amenities: (() => { try { return JSON.parse(turf.amenities); } catch { return []; } })(),
      },
      bookings: bookings.map((b) => ({ ...b, slots: JSON.parse(b.slots) as number[] })),
    });
  } catch (err) {
    console.error('[GET /api/admin/turfs/[id]]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
