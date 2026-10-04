import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/turfs — list all active turfs from database
export async function GET() {
  try {
    const turfs = await prisma.turf.findMany({
      where: { isActive: true },
      orderBy: [{ featured: 'desc' }, { rating: 'desc' }],
    });

    // Parse JSON fields back to arrays/objects
    const parsed = turfs.map((t: { images: string; amenities: string; sports: string; [key: string]: unknown }) => ({
      ...t,
      images: JSON.parse(t.images),
      amenities: JSON.parse(t.amenities),
      sports: JSON.parse(t.sports),
    }));

    return NextResponse.json({ turfs: parsed });
  } catch (err) {
    console.error('[GET /api/turfs]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
