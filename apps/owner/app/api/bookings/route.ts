import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/bookings — all bookings for turfs owned by this owner
// In production this would be filtered by authenticated owner ID.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const turfId = searchParams.get('turfId');
  const status = searchParams.get('status'); // CONFIRMED | COMPLETED | CANCELLED | all

  try {
    const whereClause: Record<string, unknown> = {};
    if (turfId) whereClause.turfId = turfId;
    if (status && status !== 'all') whereClause.status = status.toUpperCase();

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

    // Parse slots JSON back to number[]
    const parsed = bookings.map((b: { slots: string; [key: string]: unknown }) => ({
      ...b,
      slots: JSON.parse(b.slots) as number[],
    }));

    return NextResponse.json({ bookings: parsed });
  } catch (err) {
    console.error('[GET /api/bookings]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
