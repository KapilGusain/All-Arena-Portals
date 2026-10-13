import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'turf_super_secret_jwt_key_2026_xyz987654321';

export interface TokenPayload {
  userId: string;
  phone: string;
  email?: string | null;
  name: string;
  role: string;
}

export function signToken(payload: TokenPayload, expiresIn: string | number = '30d'): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn } as jwt.SignOptions);
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch (err) {
    return null;
  }
}
