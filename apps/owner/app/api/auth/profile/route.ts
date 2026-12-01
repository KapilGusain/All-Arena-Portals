import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { cacheDel, cacheKeys } from '@turf/cache';
import { verifyOwnerToken, signOwnerToken } from '@/lib/jwt';

export async function PATCH(request: NextRequest) {
  try {
    const token = request.cookies.get('owner_auth_token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = verifyOwnerToken(token);
    if (!payload?.ownerId) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const { name, currentPassword, newPassword } = await request.json();

    const owner = await prisma.owner.findUnique({ where: { id: payload.ownerId } });
    if (!owner) return NextResponse.json({ error: 'Owner not found' }, { status: 404 });

    const data: any = {};

    if (name?.trim()) {
      data.name = name.trim();
    }

    if (newPassword) {
      if (newPassword.length < 8) {
        return NextResponse.json({ error: 'New password must be at least 8 characters' }, { status: 400 });
      }
      if (owner.passwordHash) {
        if (!currentPassword) {
          return NextResponse.json({ error: 'Current password is required to set a new password' }, { status: 400 });
        }
        const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
        const failedAttempts = await prisma.otpRateLimit.count({
          where: {
            email: `ownerpwdchange:${payload.ownerId}`,
            createdAt: { gte: fifteenMinutesAgo },
          },
        });
        if (failedAttempts >= 5) {
          return NextResponse.json(
            { error: 'Too many incorrect password attempts. Please wait 15 minutes before trying again.' },
            { status: 429 }
          );
        }

        const valid = await bcrypt.compare(currentPassword, owner.passwordHash);
        if (!valid) {
          await prisma.otpRateLimit.create({
            data: { email: `ownerpwdchange:${payload.ownerId}`, ip: null },
          });
          return NextResponse.json({ error: 'Current password is incorrect' }, { status: 401 });
        }

        await prisma.otpRateLimit.deleteMany({
          where: { email: `ownerpwdchange:${payload.ownerId}` },
        });
      }
      data.passwordHash = await bcrypt.hash(newPassword, 12);
      data.tokenVersion = { increment: 1 };
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
    }

    const updated = await prisma.owner.update({
      where: { id: payload.ownerId },
      data,
      select: { id: true, name: true, phone: true, email: true, status: true, tokenVersion: true },
    });

    await cacheDel(cacheKeys.ownerSession(payload.ownerId));

    const response = NextResponse.json({
      success: true,
      owner: {
        id: updated.id,
        name: updated.name,
        phone: updated.phone,
        email: updated.email,
        status: updated.status,
      },
    });

    // If password changed, update session cookie with new tokenVersion
    if (newPassword) {
      const newToken = signOwnerToken({
        ownerId: updated.id,
        email: updated.email,
        name: updated.name,
        status: updated.status,
        tokenVersion: updated.tokenVersion,
      });

      response.cookies.set('owner_auth_token', newToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60,
        path: '/',
      });
    }

    return response;
  } catch (err) {
    console.error('[PATCH /api/auth/profile (owner)]', err);
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  }
}
