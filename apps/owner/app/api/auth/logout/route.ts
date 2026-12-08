import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyOwnerToken } from '@/lib/jwt';
import { cacheDel, cacheKeys } from '@turf/cache';

export async function POST(request: NextRequest) {
  try {
    const cookieToken = request.cookies.get('owner_auth_token')?.value;
    const authHeader = request.headers.get('authorization');
    const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    const token = cookieToken || headerToken;

    if (token) {
      const payload = verifyOwnerToken(token);
      if (payload?.ownerId) {
        await Promise.all([
          prisma.owner.update({
            where: { id: payload.ownerId },
            data: { tokenVersion: { increment: 1 } },
          }).catch(() => {}),
          cacheDel(cacheKeys.ownerSession(payload.ownerId)),
        ]);
      }
    }
  } catch (err) {
    console.error('[POST /api/auth/logout (owner)]', err);
  }

  const response = NextResponse.json({ success: true, message: 'Logged out successfully' });
  response.cookies.set('owner_auth_token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });
  return response;
}
