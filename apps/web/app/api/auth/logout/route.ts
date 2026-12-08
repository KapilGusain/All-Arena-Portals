import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyToken } from '@/lib/jwt';
import { cacheDel, cacheKeys } from '@turf/cache';

export async function POST(request: NextRequest) {
  try {
    const cookieToken = request.cookies.get('auth_token')?.value;
    const authHeader = request.headers.get('authorization');
    const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    const token = cookieToken || headerToken;

    if (token) {
      const payload = verifyToken(token);
      if (payload?.userId) {
        await Promise.all([
          prisma.user.update({
            where: { id: payload.userId },
            data: { tokenVersion: { increment: 1 } },
          }).catch(() => {}),
          cacheDel(cacheKeys.userSession(payload.userId)),
        ]);
      }
    }
  } catch (err) {
    console.error('[POST /api/auth/logout]', err);
  }

  const response = NextResponse.json({ success: true, message: 'Logged out successfully' });
  response.cookies.set('auth_token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });
  return response;
}
