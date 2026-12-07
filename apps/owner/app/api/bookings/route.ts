import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateOwner } from '@/lib/auth-guard';

// GET /api/bookings?status=&turfId= — bookings for authenticated owner's turfs
export async function GET(request: NextRequest) {
  const auth = await authenticateOwner(request);
  if (!auth.success) return auth.response;

  const ownerId = auth.owner.ownerId;
  const { searchParams } = new URL(request.url);
  const turfId = searchParams.get('turfId');
  const status = searchParams.get('status');

  try {
    // Get all turfs belonging to this authenticated owner
    const ownerTurfs = await prisma.turf.findMany({
      where: { ownerId },
      select: { id: true },
    });
    const turfIds = ownerTurfs.map((t) => t.id);

    if (turfIds.length === 0) {
      return NextResponse.json({ bookings: [] });
    }

    if (turfId && !turfIds.includes(turfId)) {
      return NextResponse.json({ error: 'Access denied: Turf not owned by you' }, { status: 403 });
    }

    const whereClause: Record<string, unknown> = {
      turfId: turfId ? turfId : { in: turfIds },
    };
    if (status && status !== 'all') {
      whereClause.status = status.toUpperCase();
    }

    const bookings = await prisma.booking.findMany({
      where: whereClause,
      include: {
        turf: {
          select: { name: true, location: true, pricePerHour: true },
        },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    });

    const nowMs = Date.now();
    const getTimes = (dateStr: string, slots: number[]) => {
      const [year, month, day] = dateStr.split('-').map(Number);
      const startHour = slots.length > 0 ? Math.min(...slots) : 0;
      const endHour = slots.length > 0 ? Math.max(...slots) + 1 : 0;
      const startMs = new Date(year, month - 1, day, startHour, 0, 0).getTime();
      const endMs = new Date(year, month - 1, day, endHour, 0, 0).getTime();
      return { startMs, endMs };
    };

    const parsed = bookings
      .map((b) => ({
        ...b,
        slots: (JSON.parse(b.slots) as number[]).sort((a, c) => a - c),
      }))
      .sort((a, b) => {
        const aTime = getTimes(a.date, a.slots);
        const bTime = getTimes(b.date, b.slots);
        const aUpcoming = aTime.endMs > nowMs && a.status !== 'CANCELLED';
        const bUpcoming = bTime.endMs > nowMs && b.status !== 'CANCELLED';

        if (aUpcoming && !bUpcoming) return -1;
        if (!aUpcoming && bUpcoming) return 1;
        if (aUpcoming && bUpcoming) return aTime.startMs - bTime.startMs;
        return bTime.startMs - aTime.startMs;
      });

    return NextResponse.json({ bookings: parsed });
  } catch (err) {
    console.error('[GET /api/bookings (owner)]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
