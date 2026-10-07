import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/bookings?ownerId=&status=&turfId= — bookings for owner's turfs
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const ownerId = searchParams.get('ownerId');
  const turfId = searchParams.get('turfId');
  const status = searchParams.get('status');

  if (!ownerId) {
    return NextResponse.json({ error: 'ownerId is required' }, { status: 400 });
  }

  try {
    // Get all turfs belonging to this owner
    const ownerTurfs = await prisma.turf.findMany({
      where: { ownerId },
      select: { id: true },
    });
    const turfIds = ownerTurfs.map((t) => t.id);

    if (turfIds.length === 0) {
      return NextResponse.json({ bookings: [] });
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
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    const parsed = bookings.map((b) => ({
      ...b,
      slots: JSON.parse(b.slots) as number[],
    }));

    return NextResponse.json({ bookings: parsed });
  } catch (err) {
    console.error('[GET /api/bookings]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
