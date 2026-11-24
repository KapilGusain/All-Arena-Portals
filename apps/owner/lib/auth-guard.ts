import { NextRequest, NextResponse } from 'next/server';
import { verifyOwnerToken, OwnerTokenPayload } from '@/lib/jwt';
import prisma from '@/lib/prisma';

export type AuthOwnerResult =
  | { success: true; owner: OwnerTokenPayload }
  | { success: false; response: NextResponse };

/**
 * Validates owner_auth_token cookie or Bearer authorization header.
 * Verifies JWT signature, confirms owner exists in DB, and enforces emailVerified + APPROVED status.
 */
export async function authenticateOwner(
  request: NextRequest,
  options?: { requireApproved?: boolean }
): Promise<AuthOwnerResult> {
  const requireApproved = options?.requireApproved ?? true;
  const cookieToken = request.cookies.get('owner_auth_token')?.value;
  const authHeader = request.headers.get('authorization');
  const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  const token = cookieToken || headerToken;
  if (!token) {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Unauthorized: Owner session token required' },
        { status: 401 }
      ),
    };
  }

  const payload = verifyOwnerToken(token);
  if (!payload || !payload.ownerId) {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Forbidden: Invalid or expired owner session' },
        { status: 403 }
      ),
    };
  }

  const ownerRecord = await prisma.owner.findUnique({
    where: { id: payload.ownerId },
    select: { id: true, email: true, status: true, emailVerified: true, tokenVersion: true },
  });

  if (!ownerRecord) {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Forbidden: Owner account not found' },
        { status: 403 }
      ),
    };
  }

  // Session revocation guard (tokenVersion check)
  if (payload.tokenVersion !== undefined && ownerRecord.tokenVersion !== payload.tokenVersion) {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Unauthorized: Session revoked. Please log in again.' },
        { status: 401 }
      ),
    };
  }

  if (!ownerRecord.emailVerified) {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Forbidden: Email verification required before accessing portal APIs' },
        { status: 403 }
      ),
    };
  }

  if (requireApproved && ownerRecord.status !== 'APPROVED') {
    return {
      success: false,
      response: NextResponse.json(
        { error: `Forbidden: Owner account status is ${ownerRecord.status.toLowerCase()} administrator approval` },
        { status: 403 }
      ),
    };
  }

  return { success: true, owner: payload };
}
