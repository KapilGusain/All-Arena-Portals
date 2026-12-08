import jwt from 'jsonwebtoken';

const INSECURE_FALLBACKS = [
  'turf_owner_secret_jwt_key_2026',
  'turf_admin_secret_jwt_key_2026_CHANGEME',
  'turf_super_secret_jwt_key_2026_xyz987654321',
  'secret',
  'changeme',
];

export function getOwnerJwtSecret(): string {
  const secret = process.env.OWNER_JWT_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';

  if (!secret) {
    if (isProduction) {
      throw new Error(
        'FATAL: OWNER_JWT_SECRET environment variable is missing for Owner service in production.'
      );
    }
    console.warn('[SECURITY WARNING] Using development-only fallback OWNER_JWT_SECRET for Owner. Set OWNER_JWT_SECRET in .env');
    return 'turf_owner_secret_jwt_key_2026_dev_only';
  }

  if (isProduction) {
    if (INSECURE_FALLBACKS.includes(secret) || secret.length < 32) {
      throw new Error(
        'FATAL: Insecure OWNER_JWT_SECRET detected in production. Secret must be at least 32 characters and distinct from default values.'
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
  tokenVersion?: number;
}

export function signOwnerToken(
  payload: OwnerTokenPayload,
  expiresIn: string | number = '30d'
): string {
  return jwt.sign(
    { ...payload, tokenVersion: payload.tokenVersion ?? 0 },
    getOwnerJwtSecret(),
    { expiresIn, issuer: 'turf-owner', audience: 'turf-owner-client' } as jwt.SignOptions
  );
}

export function verifyOwnerToken(token: string): OwnerTokenPayload | null {
  try {
    return jwt.verify(token, getOwnerJwtSecret(), {
      issuer: 'turf-owner',
      audience: 'turf-owner-client',
    }) as OwnerTokenPayload;
  } catch {
    try {
      const decoded = jwt.verify(token, getOwnerJwtSecret()) as any;
      if (decoded && decoded.ownerId && (!decoded.iss || decoded.iss === 'turf-owner')) {
        return decoded as OwnerTokenPayload;
      }
      return null;
    } catch {
      return null;
    }
  }
}

export interface PendingOwnerRegPayload {
  purpose: 'pending_owner_register';
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
}

export function signPendingOwnerRegToken(
  payload: Omit<PendingOwnerRegPayload, 'purpose'>
): string {
  return jwt.sign(
    { ...payload, purpose: 'pending_owner_register' },
    getOwnerJwtSecret(),
    { expiresIn: '15m', issuer: 'turf-owner', audience: 'turf-owner-register' } as jwt.SignOptions
  );
}

export function verifyPendingOwnerRegToken(token: string): PendingOwnerRegPayload | null {
  try {
    const decoded = jwt.verify(token, getOwnerJwtSecret(), {
      issuer: 'turf-owner',
      audience: 'turf-owner-register',
    }) as PendingOwnerRegPayload;
    if (decoded && decoded.purpose === 'pending_owner_register' && decoded.email && decoded.passwordHash) {
      return decoded;
    }
    return null;
  } catch {
    return null;
  }
}
