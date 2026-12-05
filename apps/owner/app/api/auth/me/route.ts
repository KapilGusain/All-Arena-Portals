import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyOwnerToken } from '@/lib/jwt';
import { CACHE_TTL, cacheGet, cacheKeys, cacheSet } from '@turf/cache';

function unauthorizedResponse(clearCookie: boolean) {
  const res = NextResponse.json({ owner: null });
  if (clearCookie) {
    res.cookies.set('owner_auth_token', '', {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 0,
      path: '/',
    });
  }
  return res;
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get('owner_auth_token')?.value;
  try {
    if (!token) return unauthorizedResponse(false);

    const payload = verifyOwnerToken(token);
    if (!payload?.ownerId) return unauthorizedResponse(true);

    const sessionKey = cacheKeys.ownerSession(payload.ownerId);
    let owner = await cacheGet<{
      id: string;
      name: string;
      phone: string;
      email: string;
      status: string;
      tokenVersion: number;
      turfs: Array<{ id: string; name: string; slug: string | null; approvalStatus: string; isActive: boolean }>;
    }>(sessionKey);

    if (!owner) {
      owner = await prisma.owner.findUnique({
        where: { id: payload.ownerId },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          status: true,
          tokenVersion: true,
          turfs: { select: { id: true, name: true, slug: true, approvalStatus: true, isActive: true } },
        },
      });
      if (owner) {
        await cacheSet(sessionKey, owner, CACHE_TTL.SESSION);
      }
    }

    if (!owner) return unauthorizedResponse(true);

    if (payload.tokenVersion !== undefined && owner.tokenVersion !== payload.tokenVersion) {
      return unauthorizedResponse(true);
    }

    const { tokenVersion, ...safeOwner } = owner;
    void tokenVersion;
    return NextResponse.json({ owner: safeOwner, token: token || null });
  } catch (err) {
    console.error('[GET /api/auth/me (owner)]', err);
    return unauthorizedResponse(Boolean(token));
  }
}
