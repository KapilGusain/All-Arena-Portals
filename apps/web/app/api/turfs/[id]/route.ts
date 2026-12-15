import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { slugify } from '@/lib/utils';
import { CACHE_TTL, cacheGet, cacheKeys, cacheSet } from '@turf/cache';

function normalizeVenueText(value?: string | null): string {
  return value ? value.trim().toLowerCase().replace(/\s+/g, ' ') : '';
}

function isSameVenueAddress(
  a: { id: string; ownerId: string; address?: string | null; location: string; city: string },
  b: { id: string; ownerId: string; address?: string | null; location: string; city: string }
): boolean {
  if (a.ownerId !== b.ownerId || a.id === b.id) return false;
  const addrA = normalizeVenueText(a.address);
  const addrB = normalizeVenueText(b.address);
  if (addrA && addrB) {
    return addrA === addrB;
  }
  if (!addrA && !addrB) {
    return (
      normalizeVenueText(a.location) === normalizeVenueText(b.location) &&
      normalizeVenueText(a.city) === normalizeVenueText(b.city)
    );
  }
  return false;
}

async function getSameVenuePitches(turf: {
  id: string;
  ownerId: string;
  address?: string | null;
  location: string;
  city: string;
}) {
  const candidates = await prisma.turf.findMany({
    where: {
      ownerId: turf.ownerId,
      isActive: true,
      approvalStatus: 'APPROVED',
      id: { not: turf.id },
    },
    select: {
      id: true,
      slug: true,
      name: true,
      location: true,
      city: true,
      address: true,
      pricePerHour: true,
      surface: true,
      size: true,
      sports: true,
      images: true,
      ownerId: true,
    },
    orderBy: { createdAt: 'asc' },
  });

  return candidates
    .filter((c) => isSameVenueAddress(turf, c))
    .map((c) => ({
      id: c.id,
      slug: c.slug || slugify(c.name),
      name: c.name,
      location: c.location,
      city: c.city,
      pricePerHour: c.pricePerHour,
      surface: c.surface,
      size: c.size,
      sports: JSON.parse(c.sports) as string[],
      images: JSON.parse(c.images) as string[],
    }));
}

// GET /api/turfs/[id] — single turf details by CUID id, slug, or turf name
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const rawParam = decodeURIComponent(id || '').trim();
    const slugVariant = slugify(rawParam);

    const cacheKey = cacheKeys.turfDetail(rawParam);
    const cachedTurf = await cacheGet<{
      id: string;
      ownerId: string;
      address?: string | null;
      location: string;
      city: string;
      [key: string]: unknown;
    }>(cacheKey);
    if (cachedTurf && cachedTurf.ownerId) {
      const siblingTurfs = await getSameVenuePitches(cachedTurf);
      return NextResponse.json({ turf: cachedTurf, siblingTurfs });
    }

    // 1. Primary indexed lookup by id or slug (approved + active only)
    const slugOrList: Array<{ id?: string; slug?: string }> = [
      { id: rawParam },
      { slug: rawParam },
    ];
    if (slugVariant && slugVariant !== rawParam) {
      slugOrList.push({ slug: slugVariant });
    }

    let turf = await prisma.turf.findFirst({
      where: {
        OR: slugOrList,
        isActive: true,
        approvalStatus: 'APPROVED',
      },
    });

    // 2. Indexed name fallback (uses Turf_name_approvalStatus_isActive_idx)
    if (!turf) {
      turf = await prisma.turf.findFirst({
        where: {
          name: rawParam,
          isActive: true,
          approvalStatus: 'APPROVED',
        },
      });
    }

    // 3. Narrow fallback ONLY for legacy rows where slug IS NULL (fetches only id + name, no TEXT blobs)
    if (!turf) {
      const unslugged = await prisma.turf.findMany({
        where: { isActive: true, approvalStatus: 'APPROVED', slug: null },
        select: { id: true, name: true },
      });
      const matched = unslugged.find((t) => {
        const genSlug = slugify(t.name);
        return (
          genSlug === rawParam ||
          genSlug === slugVariant ||
          t.name.toLowerCase() === rawParam.toLowerCase()
        );
      });
      if (matched) {
        turf = await prisma.turf.findUnique({ where: { id: matched.id } });
      }
    }

    if (!turf) {
      return NextResponse.json({ error: 'Turf not found or not currently active' }, { status: 404 });
    }

    // Auto-backfill slug if it was missing
    let finalSlug = turf.slug;
    if (!finalSlug) {
      finalSlug = slugify(turf.name) || `turf-${turf.id.slice(-6)}`;
      try {
        await prisma.turf.update({
          where: { id: turf.id },
          data: { slug: finalSlug },
        });
      } catch {
        // Silent catch for potential race condition on unique slug
      }
    }

    const parsedTurf = {
      ...turf,
      slug: finalSlug,
      images: JSON.parse(turf.images) as string[],
      amenities: JSON.parse(turf.amenities) as { icon: string; label: string }[],
      sports: JSON.parse(turf.sports) as string[],
    };

    // Fire-and-forget cache warm so Valkey write RTT never blocks the HTTP response
    cacheSet(cacheKey, parsedTurf, CACHE_TTL.TURF_DETAIL).catch(() => {});
    if (turf.id !== rawParam) {
      cacheSet(cacheKeys.turfDetail(turf.id), parsedTurf, CACHE_TTL.TURF_DETAIL).catch(() => {});
    }

    const siblingTurfs = await getSameVenuePitches(turf);

    return NextResponse.json(
      {
        turf: parsedTurf,
        siblingTurfs,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
        },
      }
    );
  } catch (err) {
    console.error('[GET /api/turfs/[id]]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
