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
  tokenVersion?: number;
}

export function signToken(payload: TokenPayload, expiresIn: string | number = '10d'): string {
  return jwt.sign(
    { ...payload, tokenVersion: payload.tokenVersion ?? 0 },
    getWebJwtSecret(),
    { expiresIn, issuer: 'turf-web', audience: 'turf-web-client' } as jwt.SignOptions
  );
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, getWebJwtSecret(), {
      issuer: 'turf-web',
      audience: 'turf-web-client',
    }) as TokenPayload;
  } catch {
    try {
      const decoded = jwt.verify(token, getWebJwtSecret()) as any;
      if (decoded && decoded.userId && (!decoded.iss || decoded.iss === 'turf-web')) {
        return decoded as TokenPayload;
      }
      return null;
    } catch {
      return null;
    }
  }
}

export interface PendingUserRegPayload {
  purpose: 'pending_user_register';
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
}

export function signPendingUserRegToken(
  payload: Omit<PendingUserRegPayload, 'purpose'>
): string {
  return jwt.sign(
    { ...payload, purpose: 'pending_user_register' },
    getWebJwtSecret(),
    { expiresIn: '15m', issuer: 'turf-web', audience: 'turf-web-register' } as jwt.SignOptions
  );
}

export function verifyPendingUserRegToken(token: string): PendingUserRegPayload | null {
  try {
    const decoded = jwt.verify(token, getWebJwtSecret(), {
      issuer: 'turf-web',
      audience: 'turf-web-register',
    }) as PendingUserRegPayload;
    if (decoded && decoded.purpose === 'pending_user_register' && decoded.email && decoded.passwordHash) {
      return decoded;
    }
    return null;
  } catch {
    return null;
  }
}
