import { NextRequest, NextResponse } from 'next/server';
import { verifyOwnerToken, OwnerTokenPayload } from '@/lib/jwt';
import prisma from '@/lib/prisma';

export type AuthOwnerResult =
  | { success: true; owner: OwnerTokenPayload }
  | { success: false; response: NextResponse };

/**
 * Validates owner_auth_token cookie or Bearer authorization header.
 * Verifies JWT signature and confirms the owner exists in the database.
 */
export async function authenticateOwner(request: NextRequest): Promise<AuthOwnerResult> {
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
    select: { id: true, email: true, status: true },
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

  return { success: true, owner: payload };
}
