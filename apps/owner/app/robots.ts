import type { MetadataRoute } from 'next';
import { OWNER_SITE_URL } from '@/lib/site-config';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/login', '/register', '/partner-policies'],
        disallow: ['/api/', '/dashboard', '/bookings', '/earnings', '/slots', '/my-turf', '/settings', '/setup-turf'],
      },
    ],
    sitemap: `${OWNER_SITE_URL}/sitemap.xml`,
    host: OWNER_SITE_URL,
  };
}
