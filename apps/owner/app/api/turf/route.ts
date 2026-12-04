import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateOwner } from '@/lib/auth-guard';
import { cacheDel, cacheKeys, invalidateTurfCache } from '@turf/cache';

function generateSlug(text: string): string {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}

// GET /api/turf — get the authenticated owner's turf details
export async function GET(request: NextRequest) {
  const auth = await authenticateOwner(request, { requireApproved: false });
  if (!auth.success) return auth.response;

  const ownerId = auth.owner.ownerId;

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

// POST /api/turf — create turf for authenticated owner
export async function POST(request: NextRequest) {
  const auth = await authenticateOwner(request, { requireApproved: false });
  if (!auth.success) return auth.response;

  const ownerId = auth.owner.ownerId;

  try {
    const body = await request.json();
    const {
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
      nightChargeNotice,
      sports,
      amenities,
      images,
    } = body;

    if (!name?.trim()) return NextResponse.json({ error: 'Turf name is required' }, { status: 400 });
    if (!location?.trim()) return NextResponse.json({ error: 'Location is required' }, { status: 400 });
    if (!city?.trim()) return NextResponse.json({ error: 'City is required' }, { status: 400 });
    if (!surface?.trim()) return NextResponse.json({ error: 'Surface type is required' }, { status: 400 });
    if (!pricePerHour || isNaN(Number(pricePerHour))) return NextResponse.json({ error: 'Valid price per hour is required' }, { status: 400 });

    const openH = Number(openHour) || 6;
    const closeH = Number(closeHour) || 23;
    if (openH >= closeH) {
      return NextResponse.json({ error: 'Close hour must be greater than open hour' }, { status: 400 });
    }

    if (images && Array.isArray(images) && images.length > 8) {
      return NextResponse.json({ error: 'Maximum 8 images allowed per turf' }, { status: 400 });
    }

    // Check owner doesn't already have an APPROVED turf (can still have a pending one)
    const existing = await prisma.turf.findFirst({ where: { ownerId } });
    if (existing && existing.approvalStatus === 'APPROVED') {
      return NextResponse.json({ error: 'Your turf is already approved. Use PATCH to update.' }, { status: 409 });
    }
    if (existing && existing.approvalStatus === 'PENDING_REVIEW') {
      return NextResponse.json({ error: 'A registration request is already pending review. Use PATCH to update.' }, { status: 409 });
    }

    let slug = generateSlug(name) || `turf-${Date.now().toString().slice(-6)}`;
    const slugCollision = await prisma.turf.findUnique({ where: { slug } });
    if (slugCollision) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const turf = await prisma.turf.create({
      data: {
        name: name.trim(),
        slug,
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
        openHour: openH,
        closeHour: closeH,
        nightChargeNotice:
          typeof nightChargeNotice === 'string' && nightChargeNotice.trim()
            ? nightChargeNotice.trim().slice(0, 300)
            : null,
        sports: JSON.stringify(Array.isArray(sports) ? sports : []),
        amenities: JSON.stringify(Array.isArray(amenities) ? amenities : []),
        images: JSON.stringify(Array.isArray(images) ? images : []),
        isActive: false,
        approvalStatus: 'PENDING_REVIEW',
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

// PATCH /api/turf — update the authenticated owner's turf with strict allowlist
export async function PATCH(request: NextRequest) {
  const auth = await authenticateOwner(request, { requireApproved: false });
  if (!auth.success) return auth.response;

  const ownerId = auth.owner.ownerId;

  try {
    const body = await request.json();
    const { id } = body;

    if (!id || typeof id !== 'string') {
      return NextResponse.json({ error: 'Turf ID required' }, { status: 400 });
    }

    // Verify ownership
    const existing = await prisma.turf.findFirst({ where: { id, ownerId } });
    if (!existing) {
      return NextResponse.json({ error: 'Turf not found or access denied' }, { status: 403 });
    }

    // Cannot edit an APPROVED turf via this route (use my-turf page)
    // Can edit PENDING_REVIEW or REJECTED turfs

    // Explicit allowlist of editable fields
    const updateData: Record<string, unknown> = {};

    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || !body.name.trim()) {
        return NextResponse.json({ error: 'Valid turf name is required' }, { status: 400 });
      }
      updateData.name = body.name.trim();
      let newSlug = generateSlug(body.name);
      if (newSlug) {
        const collision = await prisma.turf.findFirst({
          where: { slug: newSlug, id: { not: existing.id } },
        });
        if (collision) {
          newSlug = `${newSlug}-${Date.now().toString().slice(-4)}`;
        }
        updateData.slug = newSlug;
      }
    }

    if (body.tagline !== undefined) {
      updateData.tagline = typeof body.tagline === 'string' ? body.tagline.trim() : null;
    }

    if (body.location !== undefined) {
      if (typeof body.location !== 'string' || !body.location.trim()) {
        return NextResponse.json({ error: 'Valid location is required' }, { status: 400 });
      }
      updateData.location = body.location.trim();
    }

    if (body.city !== undefined) {
      if (typeof body.city !== 'string' || !body.city.trim()) {
        return NextResponse.json({ error: 'Valid city is required' }, { status: 400 });
      }
      updateData.city = body.city.trim();
    }

    if (body.address !== undefined) {
      updateData.address = typeof body.address === 'string' ? body.address.trim() : null;
    }

    if (body.mapUrl !== undefined) {
      updateData.mapUrl = typeof body.mapUrl === 'string' ? body.mapUrl.trim() : null;
    }

    if (body.description !== undefined) {
      updateData.description = typeof body.description === 'string' ? body.description.trim() : null;
    }

    if (body.surface !== undefined) {
      if (typeof body.surface !== 'string' || !body.surface.trim()) {
        return NextResponse.json({ error: 'Valid surface type is required' }, { status: 400 });
      }
      updateData.surface = body.surface.trim();
    }

    if (body.size !== undefined) {
      updateData.size = typeof body.size === 'string' ? body.size.trim() : '5-a-side';
    }

    if (body.dimensions !== undefined) {
      updateData.dimensions = typeof body.dimensions === 'string' ? body.dimensions.trim() : null;
    }

    if (body.capacity !== undefined) {
      updateData.capacity = typeof body.capacity === 'string' ? body.capacity.trim() : null;
    }

    if (body.pricePerHour !== undefined) {
      const price = Number(body.pricePerHour);
      if (isNaN(price) || price <= 0) {
        return NextResponse.json({ error: 'Price per hour must be a positive number' }, { status: 400 });
      }
      updateData.pricePerHour = price;
    }

    let openHour = existing.openHour;
    let closeHour = existing.closeHour;

    if (body.openHour !== undefined) {
      const oh = Number(body.openHour);
      if (isNaN(oh) || oh < 0 || oh > 23) {
        return NextResponse.json({ error: 'Open hour must be between 0 and 23' }, { status: 400 });
      }
      openHour = oh;
      updateData.openHour = oh;
    }

    if (body.closeHour !== undefined) {
      const ch = Number(body.closeHour);
      if (isNaN(ch) || ch < 0 || ch > 23) {
        return NextResponse.json({ error: 'Close hour must be between 0 and 23' }, { status: 400 });
      }
      closeHour = ch;
      updateData.closeHour = ch;
    }

    if (openHour >= closeHour) {
      return NextResponse.json({ error: 'Close hour must be greater than open hour' }, { status: 400 });
    }

    if (body.nightChargeNotice !== undefined) {
      if (typeof body.nightChargeNotice === 'string') {
        const trimmed = body.nightChargeNotice.trim();
        if (trimmed.length > 300) {
          return NextResponse.json(
            { error: 'Night charge notice must be 300 characters or fewer' },
            { status: 400 }
          );
        }
        updateData.nightChargeNotice = trimmed || null;
      } else {
        updateData.nightChargeNotice = null;
      }
    }

    if (body.images !== undefined) {
      if (!Array.isArray(body.images)) {
        return NextResponse.json({ error: 'Images must be an array' }, { status: 400 });
      }
      if (body.images.length > 8) {
        return NextResponse.json({ error: 'Maximum 8 images allowed per turf' }, { status: 400 });
      }
      updateData.images = JSON.stringify(body.images);
    }

    if (body.amenities !== undefined) {
      if (!Array.isArray(body.amenities)) {
        return NextResponse.json({ error: 'Amenities must be an array' }, { status: 400 });
      }
      updateData.amenities = JSON.stringify(body.amenities);
    }

    if (body.sports !== undefined) {
      if (!Array.isArray(body.sports)) {
        return NextResponse.json({ error: 'Sports must be an array' }, { status: 400 });
      }
      updateData.sports = JSON.stringify(body.sports);
    }

    // Allow owner to re-submit a rejected turf for review
    if (body.resubmit === true) {
      updateData.approvalStatus = 'PENDING_REVIEW';
    }

    const updated = await prisma.turf.update({
      where: { id },
      data: updateData,
    });

    await Promise.all([
      invalidateTurfCache(updated),
      cacheDel(cacheKeys.ownerSession(auth.owner.ownerId)),
    ]);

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
