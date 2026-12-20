import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAdminCookieOptions, verifyAdminToken } from '@/lib/jwt';

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get('admin_auth_token')?.value;
    if (token) {
      const payload = verifyAdminToken(token);
      if (payload?.adminId) {
        await prisma.user
          .update({
            where: { id: payload.adminId },
            data: { tokenVersion: { increment: 1 } },
          })
          .catch(() => {});
      }
    }
  } catch (err) {
    console.error('[POST /api/admin/auth/logout]', err);
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set('admin_auth_token', '', getAdminCookieOptions(request, 0));
  return response;
}
