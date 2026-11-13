import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/turfs/[id] — single turf details
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const turf = await prisma.turf.findUnique({
      where: { id },
    });

    if (!turf || !turf.isActive || turf.approvalStatus !== 'APPROVED') {
      return NextResponse.json({ error: 'Turf not found or not currently active' }, { status: 404 });
    }

    return NextResponse.json({
      turf: {
        ...turf,
        images: JSON.parse(turf.images) as string[],
        amenities: JSON.parse(turf.amenities) as { icon: string; label: string }[],
        sports: JSON.parse(turf.sports) as string[],
      },
    });
  } catch (err) {
    console.error('[GET /api/turfs/[id]]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
