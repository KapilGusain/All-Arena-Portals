import type { Metadata } from 'next';
import prisma from '@/lib/prisma';
import { SITE_URL } from '@/lib/site-config';
import { slugify } from '@/lib/utils';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const rawParam = decodeURIComponent(id || '').trim();
  const slugVariant = slugify(rawParam);

  try {
    const turf = await prisma.turf.findFirst({
      where: {
        OR: [{ id: rawParam }, { slug: rawParam }, { slug: slugVariant }, { name: rawParam }],
        isActive: true,
        approvalStatus: 'APPROVED',
      },
      select: {
        id: true,
        name: true,
        slug: true,
        tagline: true,
        location: true,
        city: true,
        pricePerHour: true,
        sports: true,
        images: true,
      },
    });

    if (!turf) {
      return {
        title: 'Sports Arena Booking',
        alternates: { canonical: `/turfs/${encodeURIComponent(rawParam)}` },
      };
    }

    const canonicalSlug = turf.slug || slugify(turf.name) || turf.id;
    const canonicalPath = `/turfs/${encodeURIComponent(canonicalSlug)}`;
    let sportsList: string[] = [];
    let imagesList: string[] = [];
    try {
      sportsList = JSON.parse(turf.sports) as string[];
    } catch {}
    try {
      imagesList = JSON.parse(turf.images) as string[];
    } catch {}

    const sportsText = sportsList.length > 0 ? sportsList.join(', ') : 'Sports';
    const title = `${turf.name} — ${sportsText} Booking in ${turf.location}, ${turf.city}`;
    const description =
      turf.tagline?.trim() ||
      `Book ${turf.name} in ${turf.location}, ${turf.city} for ${sportsText} at ₹${turf.pricePerHour}/hr. Live court availability & instant confirmation on AllArena.`;
    const ogImage = imagesList.find((u) => !/\.(mp4|webm|mov)/i.test(u)) || '/opengraph-image';

    return {
      title,
      description,
      alternates: {
        canonical: canonicalPath,
      },
      openGraph: {
        title,
        description,
        url: `${SITE_URL}${canonicalPath}`,
        type: 'website',
        images: [{ url: ogImage, alt: turf.name }],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [ogImage],
      },
    };
  } catch {
    return {
      title: 'Sports Arena Booking',
      alternates: { canonical: `/turfs/${encodeURIComponent(rawParam)}` },
    };
  }
}

export default function TurfDetailLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
