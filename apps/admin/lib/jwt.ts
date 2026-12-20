import type { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';

const INSECURE_FALLBACKS = [
  'turf_admin_secret_jwt_key_2026_CHANGEME',
  'turf_owner_secret_jwt_key_2026',
  'turf_super_secret_jwt_key_2026_xyz987654321',
  'secret',
  'admin123',
  'changeme',
];

export function getAdminJwtSecret(): string {
  const secret = process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';

  if (!secret) {
    if (isProduction) {
      throw new Error(
        'FATAL: JWT_SECRET environment variable is missing in production. Refusing to run with insecure defaults.'
      );
    }
    console.warn('[SECURITY WARNING] Using development-only fallback JWT_SECRET for Admin. Set JWT_SECRET in .env');
    return 'turf_admin_secret_jwt_key_2026_dev_only';
  }

  if (isProduction) {
    if (INSECURE_FALLBACKS.includes(secret) || secret.length < 32) {
      throw new Error(
        'FATAL: Insecure JWT_SECRET detected in production. Secret must be at least 32 characters and distinct from default values.'
      );
    }
  }

  return secret;
}

export interface AdminTokenPayload {
  adminId: string;
  email: string;
  name: string;
  role: 'ADMIN';
  tokenVersion?: number;
}

export function signAdminToken(
  payload: AdminTokenPayload,
  expiresIn: string | number = '7d'
): string {
  return jwt.sign(
    { ...payload, tokenVersion: payload.tokenVersion ?? 0 },
    getAdminJwtSecret(),
    { expiresIn, issuer: 'turf-admin', audience: 'turf-admin-client' } as jwt.SignOptions
  );
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  try {
    const decoded = jwt.verify(token, getAdminJwtSecret(), {
      issuer: 'turf-admin',
      audience: 'turf-admin-client',
    }) as AdminTokenPayload;
    if (decoded && decoded.role === 'ADMIN') {
      return decoded;
    }
    return null;
  } catch {
    try {
      const decoded = jwt.verify(token, getAdminJwtSecret()) as AdminTokenPayload & { iss?: string };
      if (decoded && decoded.role === 'ADMIN' && (!decoded.iss || decoded.iss === 'turf-admin')) {
        return decoded;
      }
      return null;
    } catch {
      return null;
    }
  }
}

/**
 * Computes cookie options dynamically so cookies work over HTTPS (Vercel/TLS)
 * as well as direct HTTP + IP access when COOKIE_SECURE is not forced.
 */
export function getAdminCookieOptions(request: NextRequest, maxAge: number) {
  const override = process.env.COOKIE_SECURE?.trim().toLowerCase();
  let secure: boolean;
  if (override === 'true') {
    secure = true;
  } else if (override === 'false') {
    secure = false;
  } else {
    const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
    secure = forwardedProto ? forwardedProto === 'https' : request.nextUrl.protocol === 'https:';
  }

  return {
    httpOnly: true,
    secure,
    sameSite: 'lax' as const,
    maxAge,
    path: '/',
  };
}
