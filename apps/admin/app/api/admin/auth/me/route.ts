import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAdminCookieOptions, verifyAdminToken } from '@/lib/jwt';

function unauthorized(request: NextRequest, clearCookie: boolean) {
  const res = NextResponse.json({ admin: null }, { status: 401 });
  if (clearCookie) {
    res.cookies.set('admin_auth_token', '', getAdminCookieOptions(request, 0));
  }
  return res;
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get('admin_auth_token')?.value;
  try {
    if (!token) {
      return unauthorized(request, false);
    }

    const payload = verifyAdminToken(token);
    if (!payload || !payload.adminId) {
      return unauthorized(request, true);
    }

    const admin = await prisma.user.findFirst({
      where: {
        id: payload.adminId,
        role: 'ADMIN',
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        tokenVersion: true,
        createdAt: true,
      },
    });

    if (!admin) {
      return unauthorized(request, true);
    }

    if (payload.tokenVersion !== undefined && admin.tokenVersion !== payload.tokenVersion) {
      return unauthorized(request, true);
    }

    const { tokenVersion, ...safeAdmin } = admin;
    void tokenVersion;
    return NextResponse.json({ admin: safeAdmin });
  } catch (err) {
    console.error('[GET /api/admin/auth/me]', err);
    return NextResponse.json({ admin: null }, { status: 500 });
  }
}
