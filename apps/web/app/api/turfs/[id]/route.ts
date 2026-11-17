import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { slugify } from '@/lib/utils';

// GET /api/turfs/[id] — single turf details by CUID id, slug, or turf name
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const rawParam = decodeURIComponent(id || '').trim();
    const slugVariant = slugify(rawParam);

    // 1. Try finding by unique ID
    let turf = await prisma.turf.findUnique({
      where: { id: rawParam },
    });

    // 2. Try finding by unique slug
    if (!turf && rawParam) {
      turf = await prisma.turf.findUnique({
        where: { slug: rawParam },
      });
    }

    // 3. Try finding by slugified variant
    if (!turf && slugVariant) {
      turf = await prisma.turf.findUnique({
        where: { slug: slugVariant },
      });
    }

    // 4. Fallback: match by name or slugified name among approved/active turfs
    if (!turf) {
      const allActive = await prisma.turf.findMany({
        where: { isActive: true, approvalStatus: 'APPROVED' },
      });
      turf =
        allActive.find(
          (t) =>
            t.slug === rawParam ||
            t.slug === slugVariant ||
            slugify(t.name) === slugVariant ||
            t.name.toLowerCase() === rawParam.toLowerCase()
        ) ?? null;
    }

    if (!turf || !turf.isActive || turf.approvalStatus !== 'APPROVED') {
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

    return NextResponse.json({
      turf: {
        ...turf,
        slug: finalSlug,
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
