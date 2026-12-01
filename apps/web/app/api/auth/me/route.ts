import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyToken } from '@/lib/jwt';
import { CACHE_TTL, cacheGet, cacheKeys, cacheSet } from '@turf/cache';

export async function GET(request: NextRequest) {
  try {
    const cookieToken = request.cookies.get('auth_token')?.value;
    const authHeader = request.headers.get('authorization');
    const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

    const token = cookieToken || headerToken;
    if (!token) {
      return NextResponse.json({ user: null }, { status: 200 });
    }

    const payload = verifyToken(token);
    if (!payload?.userId) {
      return NextResponse.json({ user: null }, { status: 200 });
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
      return NextResponse.json({ user: null }, { status: 200 });
    }

    // Invalidate revoked sessions
    if (payload.tokenVersion !== undefined && user.tokenVersion !== payload.tokenVersion) {
      return NextResponse.json({ user: null }, { status: 200 });
    }

    const { tokenVersion, ...safeUser } = user;
    return NextResponse.json({ user: safeUser });
  } catch (err) {
    console.error('[GET /api/auth/me]', err);
    return NextResponse.json({ user: null }, { status: 200 });
  }
}
