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

export const OWNER_SITE_URL = normalizeSiteUrl(
  process.env.NEXT_PUBLIC_OWNER_URL,
  process.env.NODE_ENV === 'production'
    ? 'https://allarena-owner.me'
    : 'http://localhost:3001'
);
