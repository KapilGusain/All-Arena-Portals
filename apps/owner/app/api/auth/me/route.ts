import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyOwnerToken } from '@/lib/jwt';
import { CACHE_TTL, cacheGet, cacheKeys, cacheSet } from '@turf/cache';

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('owner_auth_token')?.value;
    if (!token) return NextResponse.json({ owner: null });

    const payload = verifyOwnerToken(token);
    if (!payload?.ownerId) return NextResponse.json({ owner: null });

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

    if (!owner) return NextResponse.json({ owner: null });

    if (payload.tokenVersion !== undefined && owner.tokenVersion !== payload.tokenVersion) {
      return NextResponse.json({ owner: null });
    }

    const { tokenVersion, ...safeOwner } = owner;
    return NextResponse.json({ owner: safeOwner, token: token || null });
  } catch (err) {
    console.error('[GET /api/auth/me (owner)]', err);
    return NextResponse.json({ owner: null });
  }
}
