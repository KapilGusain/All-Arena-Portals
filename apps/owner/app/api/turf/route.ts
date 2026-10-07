import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/turf?ownerId= — get the owner's turf details
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const ownerId = searchParams.get('ownerId');

  if (!ownerId) {
    return NextResponse.json({ error: 'ownerId is required' }, { status: 400 });
  }

  try {
    const turf = await prisma.turf.findFirst({
      where: { ownerId },
      orderBy: { createdAt: 'asc' },
    });

    if (!turf) {
      return NextResponse.json({ turf: null });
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

// POST /api/turf — create turf for owner
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      ownerId,
      name,
      tagline,
      location,
      city,
      address,
      mapUrl,
      description,
      surface,
      size,
      dimensions,
      capacity,
      pricePerHour,
      openHour,
      closeHour,
      sports,
      amenities,
      images,
    } = body;

    if (!ownerId) return NextResponse.json({ error: 'ownerId required' }, { status: 400 });
    if (!name?.trim()) return NextResponse.json({ error: 'Turf name is required' }, { status: 400 });
    if (!location?.trim()) return NextResponse.json({ error: 'Location is required' }, { status: 400 });
    if (!city?.trim()) return NextResponse.json({ error: 'City is required' }, { status: 400 });
    if (!surface?.trim()) return NextResponse.json({ error: 'Surface type is required' }, { status: 400 });
    if (!pricePerHour || isNaN(Number(pricePerHour))) return NextResponse.json({ error: 'Valid price per hour is required' }, { status: 400 });

    // Check owner exists
    const owner = await prisma.owner.findUnique({ where: { id: ownerId } });
    if (!owner) return NextResponse.json({ error: 'Owner not found' }, { status: 404 });

    // Check owner doesn't already have a turf
    const existing = await prisma.turf.findFirst({ where: { ownerId } });
    if (existing) {
      return NextResponse.json({ error: 'Turf already exists. Use PATCH to update.' }, { status: 409 });
    }

    const turf = await prisma.turf.create({
      data: {
        name: name.trim(),
        tagline: tagline?.trim() || null,
        location: location.trim(),
        city: city.trim(),
        address: address?.trim() || null,
        mapUrl: mapUrl?.trim() || null,
        description: description?.trim() || null,
        surface: surface.trim(),
        size: size?.trim() || '5-a-side',
        dimensions: dimensions?.trim() || null,
        capacity: capacity?.trim() || null,
        pricePerHour: Number(pricePerHour),
        openHour: Number(openHour) || 6,
        closeHour: Number(closeHour) || 23,
        sports: JSON.stringify(Array.isArray(sports) ? sports : []),
        amenities: JSON.stringify(Array.isArray(amenities) ? amenities : []),
        images: JSON.stringify(Array.isArray(images) ? images : []),
        isActive: true,
        ownerId,
      },
    });

    return NextResponse.json({
      success: true,
      turf: {
        ...turf,
        images: JSON.parse(turf.images),
        amenities: JSON.parse(turf.amenities),
        sports: JSON.parse(turf.sports),
      },
    });
  } catch (err) {
    console.error('[POST /api/turf]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH /api/turf — update the owner's turf
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ownerId, images, amenities, sports, ...rest } = body;

    if (!id) {
      return NextResponse.json({ error: 'Turf ID required' }, { status: 400 });
    }
    if (!ownerId) {
      return NextResponse.json({ error: 'ownerId required' }, { status: 400 });
    }

    // Verify ownership
    const existing = await prisma.turf.findFirst({ where: { id, ownerId } });
    if (!existing) {
      return NextResponse.json({ error: 'Turf not found or access denied' }, { status: 403 });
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
