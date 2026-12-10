import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyToken } from '@/lib/jwt';
import { CACHE_TTL, cacheGet, cacheKeys, cacheSet } from '@turf/cache';

function unauthorizedResponse(clearCookie: boolean) {
  const res = NextResponse.json({ user: null }, { status: 200 });
  if (clearCookie) {
    res.cookies.set('auth_token', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 0,
      path: '/',
    });
  }
  return res;
}

export async function GET(request: NextRequest) {
  const cookieToken = request.cookies.get('auth_token')?.value;
  try {
    const authHeader = request.headers.get('authorization');
    const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

    const token = cookieToken || headerToken;
    if (!token) {
      return unauthorizedResponse(false);
    }

    const payload = verifyToken(token);
    if (!payload?.userId) {
      return unauthorizedResponse(Boolean(cookieToken));
    }

    type CachedUser = {
      id: string;
      name: string;
      phone: string;
      email: string | null;
      role: string;
      tokenVersion: number;
    };

    const sessionKey = cacheKeys.userSession(payload.userId);
    let user = await cacheGet<CachedUser>(sessionKey);

    if (!user) {
      user = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: { id: true, name: true, phone: true, email: true, role: true, tokenVersion: true },
      });
      if (user) {
        await cacheSet(sessionKey, user, CACHE_TTL.SESSION);
      }
    }

    if (!user) {
      return unauthorizedResponse(Boolean(cookieToken));
    }

    // Invalidate revoked sessions
    if (payload.tokenVersion !== undefined && user.tokenVersion !== payload.tokenVersion) {
      return unauthorizedResponse(Boolean(cookieToken));
    }

    const { tokenVersion, ...safeUser } = user;
    return NextResponse.json({ user: safeUser });
  } catch (err) {
    console.error('[GET /api/auth/me]', err);
    return unauthorizedResponse(Boolean(cookieToken));
  }
}
