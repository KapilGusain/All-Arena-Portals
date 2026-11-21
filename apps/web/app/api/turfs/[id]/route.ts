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

    // Single efficient query: try id, slug, or slugVariant — approved+active only
    let turf = await prisma.turf.findFirst({
      where: {
        OR: [
          { id: rawParam },
          { slug: rawParam },
          { slug: slugVariant },
          { name: rawParam },
        ],
        isActive: true,
        approvalStatus: 'APPROVED',
      },
    });

    if (!turf) {
      // Fallback: search all active approved turfs if their generated slug matches
      const allActive = await prisma.turf.findMany({
        where: { isActive: true, approvalStatus: 'APPROVED' },
      });
      turf =
        allActive.find((t) => {
          const genSlug = t.slug || slugify(t.name);
          return (
            genSlug === rawParam ||
            genSlug === slugVariant ||
            t.id === rawParam ||
            t.name.toLowerCase() === rawParam.toLowerCase()
          );
        }) || null;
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
