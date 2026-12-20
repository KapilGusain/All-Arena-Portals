import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminToken, AdminTokenPayload } from '@/lib/jwt';
import prisma from '@/lib/prisma';

export type AuthAdminResult =
  | { success: true; admin: AdminTokenPayload }
  | { success: false; response: NextResponse };

/**
 * Validates admin_auth_token cookie or Bearer authorization header.
 * Verifies JWT signature, role, and active admin existence in DB.
 */
export async function authenticateAdmin(request: NextRequest): Promise<AuthAdminResult> {
  const cookieToken = request.cookies.get('admin_auth_token')?.value;
  const authHeader = request.headers.get('authorization');
  const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  const token = cookieToken || headerToken;
  if (!token) {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Unauthorized: Admin authentication required' },
        { status: 401 }
      ),
    };
  }

  const payload = verifyAdminToken(token);
  if (!payload || !payload.adminId || payload.role !== 'ADMIN') {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Forbidden: Invalid or expired admin credentials' },
        { status: 403 }
      ),
    };
  }

  // Check admin user existence and tokenVersion in DB
  const adminUser = await prisma.user.findFirst({
    where: { id: payload.adminId, role: 'ADMIN' },
    select: { id: true, role: true, tokenVersion: true },
  });

  if (!adminUser) {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Forbidden: Admin account not found or access revoked' },
        { status: 403 }
      ),
    };
  }

  if (payload.tokenVersion !== undefined && adminUser.tokenVersion !== payload.tokenVersion) {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Session expired. Please sign in again.' },
        { status: 401 }
      ),
    };
  }

  return { success: true, admin: payload };
}
