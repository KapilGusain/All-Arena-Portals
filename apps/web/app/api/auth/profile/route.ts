import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { cacheDel, cacheKeys } from '@turf/cache';
import { verifyToken, signToken } from '@/lib/jwt';

export async function PATCH(request: NextRequest) {
  try {
    const token = request.cookies.get('auth_token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = verifyToken(token);
    if (!payload?.userId) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const { name, currentPassword, newPassword } = await request.json();

    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const data: any = {};

    if (name?.trim()) {
      data.name = name.trim();
    }

    if (newPassword) {
      if (newPassword.length < 8) {
        return NextResponse.json({ error: 'New password must be at least 8 characters' }, { status: 400 });
      }
      // Require current password verification if account has a password
      if (user.passwordHash) {
        if (!currentPassword) {
          return NextResponse.json({ error: 'Current password is required to set a new password' }, { status: 400 });
        }
        const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
        const failedAttempts = await prisma.otpRateLimit.count({
          where: {
            email: `pwdchange:${payload.userId}`,
            createdAt: { gte: fifteenMinutesAgo },
          },
        });
        if (failedAttempts >= 5) {
          return NextResponse.json(
            { error: 'Too many incorrect password attempts. Please wait 15 minutes before trying again.' },
            { status: 429 }
          );
        }

        const valid = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!valid) {
          await prisma.otpRateLimit.create({
            data: { email: `pwdchange:${payload.userId}`, ip: null },
          });
          return NextResponse.json({ error: 'Current password is incorrect' }, { status: 401 });
        }

        await prisma.otpRateLimit.deleteMany({
          where: { email: `pwdchange:${payload.userId}` },
        });
      }
      data.passwordHash = await bcrypt.hash(newPassword, 12);
      data.tokenVersion = { increment: 1 };
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
    }

    const updated = await prisma.user.update({
      where: { id: payload.userId },
      data,
      select: { id: true, name: true, phone: true, email: true, role: true, tokenVersion: true },
    });

    await cacheDel(cacheKeys.userSession(payload.userId));

    const response = NextResponse.json({
      success: true,
      user: {
        id: updated.id,
        name: updated.name,
        phone: updated.phone,
        email: updated.email,
        role: updated.role,
      },
    });

    // If password changed, update session cookie with new tokenVersion
    if (newPassword) {
      const newToken = signToken({
        userId: updated.id,
        phone: updated.phone,
        email: updated.email,
        name: updated.name,
        role: updated.role,
        tokenVersion: updated.tokenVersion,
      });

      response.cookies.set('auth_token', newToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60,
        path: '/',
      });
    }

    return response;
  } catch (err) {
    console.error('[PATCH /api/auth/profile]', err);
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  }
}
