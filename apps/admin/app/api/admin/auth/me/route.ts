import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyAdminToken } from '@/lib/jwt';

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('admin_auth_token')?.value;
    if (!token) {
      return NextResponse.json({ admin: null }, { status: 401 });
    }

    const payload = verifyAdminToken(token);
    if (!payload || !payload.adminId) {
      return NextResponse.json({ admin: null }, { status: 401 });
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
        createdAt: true,
      },
    });

    if (!admin) {
      return NextResponse.json({ admin: null }, { status: 401 });
    }

    return NextResponse.json({ admin });
  } catch (err) {
    console.error('[GET /api/admin/auth/me]', err);
    return NextResponse.json({ admin: null }, { status: 500 });
  }
}
