import jwt from 'jsonwebtoken';

const INSECURE_FALLBACKS = [
  'turf_owner_secret_jwt_key_2026',
  'turf_admin_secret_jwt_key_2026_CHANGEME',
  'turf_super_secret_jwt_key_2026_xyz987654321',
  'secret',
  'changeme',
];

export function getOwnerJwtSecret(): string {
  const secret = process.env.OWNER_JWT_SECRET || process.env.JWT_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';

  if (!secret) {
    if (isProduction) {
      throw new Error(
        'FATAL: JWT_SECRET environment variable is missing for Owner service in production.'
      );
    }
    console.warn('[SECURITY WARNING] Using development-only fallback JWT_SECRET for Owner. Set JWT_SECRET in .env');
    return 'turf_owner_secret_jwt_key_2026_dev_only';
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

export interface OwnerTokenPayload {
  ownerId: string;
  email: string;
  name: string;
  status: string;
}

export function signOwnerToken(
  payload: OwnerTokenPayload,
  expiresIn: string | number = '30d'
): string {
  return jwt.sign(payload, getOwnerJwtSecret(), { expiresIn } as jwt.SignOptions);
}

export function verifyOwnerToken(token: string): OwnerTokenPayload | null {
  try {
    return jwt.verify(token, getOwnerJwtSecret()) as OwnerTokenPayload;
  } catch {
    return null;
  }
}
