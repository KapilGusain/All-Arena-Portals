import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'turf_owner_secret_jwt_key_2026';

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
  return jwt.sign(payload, JWT_SECRET, { expiresIn } as jwt.SignOptions);
}

export function verifyOwnerToken(token: string): OwnerTokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as OwnerTokenPayload;
  } catch {
    return null;
  }
}
