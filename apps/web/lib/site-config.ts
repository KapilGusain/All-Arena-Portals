function normalizeSiteUrl(raw: string | undefined, fallback: string): string {
  const cleaned = raw?.trim().replace(/^['"]|['"]$/g, '').trim().replace(/^\/+/, '');
  if (!cleaned) return fallback;
  const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  try {
    return new URL(withProto).origin;
  } catch {
    return fallback;
  }
}

export const SITE_URL = normalizeSiteUrl(
  process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_WEB_URL,
  process.env.NODE_ENV === 'production'
    ? 'https://allarena.app'
    : 'http://localhost:3000'
);

export const SITE_CONTACT = {
  brandName: 'AllArena',
  email: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'allarena.team@gmail.com',
  phone: process.env.NEXT_PUBLIC_SUPPORT_PHONE1 || process.env.NEXT_PUBLIC_SUPPORT_PHONE || '+91 7302712607',
  phone1: process.env.NEXT_PUBLIC_SUPPORT_PHONE1 || '+91 7302712607',
  phone2: process.env.NEXT_PUBLIC_SUPPORT_PHONE2 || '+91 7417502999',
  instagramHandle: process.env.NEXT_PUBLIC_INSTAGRAM_HANDLE || '@allarena.app',
  instagramUrl: process.env.NEXT_PUBLIC_INSTAGRAM_URL || 'https://instagram.com/allarena.app',
  operatingAddress:
    process.env.NEXT_PUBLIC_OPERATING_ADDRESS ||
    'AllArena, Dehradun, Uttarakhand, 248005',
};
