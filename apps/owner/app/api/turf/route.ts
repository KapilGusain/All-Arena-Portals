import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/turf — get the owner's turf details
export async function GET() {
  try {
    // In production: filter by authenticated owner ID
    const turf = await prisma.turf.findFirst({
      orderBy: { createdAt: 'asc' },
    });

    if (!turf) {
      return NextResponse.json({ error: 'No turf found' }, { status: 404 });
    }

    return NextResponse.json({
      turf: {
        ...turf,
        images: JSON.parse(turf.images),
        amenities: JSON.parse(turf.amenities),
        sports: JSON.parse(turf.sports),
      },
    });
  } catch (err) {
    console.error('[GET /api/turf]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH /api/turf — update the owner's turf
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, images, amenities, sports, ...rest } = body;

    if (!id) {
      return NextResponse.json({ error: 'Turf ID required' }, { status: 400 });
    }

    const updated = await prisma.turf.update({
      where: { id },
      data: {
        ...rest,
        ...(images !== undefined && { images: JSON.stringify(images) }),
        ...(amenities !== undefined && { amenities: JSON.stringify(amenities) }),
        ...(sports !== undefined && { sports: JSON.stringify(sports) }),
      },
    });

    return NextResponse.json({
      success: true,
      turf: {
        ...updated,
        images: JSON.parse(updated.images),
        amenities: JSON.parse(updated.amenities),
        sports: JSON.parse(updated.sports),
      },
    });
  } catch (err) {
    console.error('[PATCH /api/turf]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
