import type { MetadataRoute } from 'next';
import prisma from '@/lib/prisma';
import { SITE_URL } from '@/lib/site-config';
import { slugify } from '@/lib/utils';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/search`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/terms`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/refund-policy`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
  ];

  try {
    const turfs = await prisma.turf.findMany({
      where: { isActive: true, approvalStatus: 'APPROVED' },
      select: { id: true, slug: true, name: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 1000,
    });

    const turfRoutes: MetadataRoute.Sitemap = turfs.map((t) => {
      const slugOrId = t.slug || slugify(t.name) || t.id;
      return {
        url: `${SITE_URL}/turfs/${encodeURIComponent(slugOrId)}`,
        lastModified: t.updatedAt,
        changeFrequency: 'daily',
        priority: 0.85,
      };
    });

    return [...staticRoutes, ...turfRoutes];
  } catch (err) {
    console.warn('[sitemap] Could not fetch turfs for sitemap:', err);
    return staticRoutes;
  }
}
