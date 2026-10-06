import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/turfs — list all active turfs from database (cached via Accelerate)
export async function GET() {
  try {
    const turfs = await prisma.turf.findMany({
      where: { isActive: true },
      orderBy: [{ featured: 'desc' }, { rating: 'desc' }],
      cacheStrategy: { ttl: 60, swr: 30 },
    });

    const parsed = turfs.map((t) => ({
      ...t,
      images: JSON.parse(t.images) as string[],
      amenities: JSON.parse(t.amenities) as { icon: string; label: string }[],
      sports: JSON.parse(t.sports) as string[],
    }));

    return NextResponse.json({ turfs: parsed });
  } catch (err) {
    console.error('[GET /api/turfs]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
