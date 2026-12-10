import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateOwner } from '@/lib/auth-guard';
import { cacheDel, cacheKeys, invalidateAdminStats, invalidateTurfCache } from '@turf/cache';

function parseTurfRecord<T extends { images: string; amenities: string; sports: string }>(turf: T) {
  return {
    ...turf,
    images: JSON.parse(turf.images),
    amenities: JSON.parse(turf.amenities),
    sports: JSON.parse(turf.sports),
  };
}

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

// GET /api/turf — get the authenticated owner's turf(s)
// Supports ?turfId=<id> for a specific turf or ?all=true for all turfs
export async function GET(request: NextRequest) {
  const auth = await authenticateOwner(request, { requireApproved: false });
  if (!auth.success) return auth.response;

  const ownerId = auth.owner.ownerId;
  const { searchParams } = new URL(request.url);
  const turfId = searchParams.get('turfId');
  const all = searchParams.get('all') === 'true';

  try {
    if (turfId) {
      const turf = await prisma.turf.findFirst({
        where: { id: turfId, ownerId },
      });

      if (!turf) {
        return NextResponse.json({ error: 'Turf not found' }, { status: 404 });
      }

      return NextResponse.json({ turf: parseTurfRecord(turf) });
    }

    const turfs = await prisma.turf.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'asc' },
    });

    const parsedTurfs = turfs.map(parseTurfRecord);

    if (all) {
      return NextResponse.json({ turfs: parsedTurfs });
    }

    return NextResponse.json({
      turf: parsedTurfs[0] ?? null,
      turfs: parsedTurfs,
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
      courtCount,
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

    const parsedCourtCount = courtCount !== undefined ? Number(courtCount) : 1;
    if (!Number.isInteger(parsedCourtCount) || parsedCourtCount < 1 || parsedCourtCount > 20) {
      return NextResponse.json({ error: 'Number of courts must be between 1 and 20' }, { status: 400 });
    }

    const openH = Number(openHour) || 6;
    const closeH = Number(closeHour) || 23;
    if (openH >= closeH) {
      return NextResponse.json({ error: 'Close hour must be greater than open hour' }, { status: 400 });
    }

    if (images && Array.isArray(images) && images.length > 8) {
      return NextResponse.json({ error: 'Maximum 8 images allowed per turf' }, { status: 400 });
    }

    const baseSlug = generateSlug(name) || `turf-${Date.now().toString().slice(-6)}`;
    let slug = baseSlug;
    const slugCollision = await prisma.turf.findUnique({ where: { slug } });
    if (slugCollision) {
      slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    }

    const createData = {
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
      courtCount: parsedCourtCount,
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
      approvalStatus: 'PENDING_REVIEW' as const,
      ownerId,
    };

    // Retry on concurrent slug collision (Prisma P2002)
    let turf;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        turf = await prisma.turf.create({
          data: { ...createData, slug },
        });
        break;
      } catch (createErr: unknown) {
        const isUniqueErr =
          typeof createErr === 'object' &&
          createErr !== null &&
          'code' in createErr &&
          (createErr as { code?: string }).code === 'P2002';
        if (!isUniqueErr || attempt === 2) throw createErr;
        slug = `${baseSlug}-${Date.now().toString().slice(-4)}-${Math.random().toString(36).slice(2, 5)}`;
      }
    }

    if (!turf) {
      return NextResponse.json({ error: 'Failed to create turf' }, { status: 500 });
    }

    await Promise.all([
      cacheDel(cacheKeys.ownerSession(ownerId)),
      invalidateAdminStats(),
    ]);

    return NextResponse.json({
      success: true,
      turf: parseTurfRecord(turf),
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

    if (body.courtCount !== undefined) {
      const cc = Number(body.courtCount);
      if (!Number.isInteger(cc) || cc < 1 || cc > 20) {
        return NextResponse.json({ error: 'Number of courts must be between 1 and 20' }, { status: 400 });
      }
      updateData.courtCount = cc;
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

    // Allow owner to toggle active status on an already-approved turf
    if (typeof body.isActive === 'boolean' && existing.approvalStatus === 'APPROVED') {
      updateData.isActive = body.isActive;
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
