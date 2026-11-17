import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { slugify } from '@/lib/utils';

// GET /api/turfs — list all active turfs from database
export async function GET() {
  try {
    const turfs = await prisma.turf.findMany({
      where: { isActive: true, approvalStatus: 'APPROVED' },
      orderBy: [{ featured: 'desc' }, { rating: 'desc' }],
    });

    const parsed = turfs.map((t) => ({
      ...t,
      slug: t.slug || slugify(t.name),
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
