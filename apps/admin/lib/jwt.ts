import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'turf_admin_secret_jwt_key_2026_CHANGEME';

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
  return jwt.sign(payload, JWT_SECRET, { expiresIn } as jwt.SignOptions);
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AdminTokenPayload;
    if (decoded && decoded.role === 'ADMIN') {
      return decoded;
    }
    return null;
  } catch {
    return null;
  }
}
