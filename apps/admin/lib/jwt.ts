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
  const secret = process.env.JWT_SECRET;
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
}

export function signAdminToken(
  payload: AdminTokenPayload,
  expiresIn: string | number = '7d'
): string {
  return jwt.sign(payload, getAdminJwtSecret(), { expiresIn } as jwt.SignOptions);
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  try {
    const decoded = jwt.verify(token, getAdminJwtSecret()) as AdminTokenPayload;
    if (decoded && decoded.role === 'ADMIN') {
      return decoded;
    }
    return null;
  } catch {
    return null;
  }
}
