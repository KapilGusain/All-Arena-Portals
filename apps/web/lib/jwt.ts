import jwt from 'jsonwebtoken';

const INSECURE_FALLBACKS = [
  'turf_super_secret_jwt_key_2026_xyz987654321',
  'turf_owner_secret_jwt_key_2026',
  'turf_admin_secret_jwt_key_2026_CHANGEME',
  'secret',
  'changeme',
];

export function getWebJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';

  if (!secret) {
    if (isProduction) {
      throw new Error(
        'FATAL: JWT_SECRET environment variable is missing for Web service in production.'
      );
    }
    console.warn('[SECURITY WARNING] Using development-only fallback JWT_SECRET for Web. Set JWT_SECRET in .env');
    return 'turf_super_secret_jwt_key_2026_dev_only';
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

export interface TokenPayload {
  userId: string;
  phone: string;
  email?: string | null;
  name: string;
  role: string;
}

export function signToken(payload: TokenPayload, expiresIn: string | number = '10d'): string {
  return jwt.sign(payload, getWebJwtSecret(), { expiresIn } as jwt.SignOptions);
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, getWebJwtSecret()) as TokenPayload;
  } catch {
    return null;
  }
}
