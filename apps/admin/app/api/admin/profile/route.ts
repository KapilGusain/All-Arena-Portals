import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { verifyAdminToken, signAdminToken } from '@/lib/jwt';

export async function PATCH(request: NextRequest) {
  try {
    const token = request.cookies.get('admin_auth_token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized: Admin session required' }, { status: 401 });
    }

    const payload = verifyAdminToken(token);
    if (!payload || !payload.adminId) {
      return NextResponse.json({ error: 'Unauthorized: Invalid session' }, { status: 401 });
    }

    const { name, currentPassword, newPassword } = await request.json();

    const admin = await prisma.user.findFirst({
      where: {
        id: payload.adminId,
        role: 'ADMIN',
      },
    });

    if (!admin) {
      return NextResponse.json({ error: 'Admin account not found in database' }, { status: 404 });
    }

    const updateData: { name?: string; passwordHash?: string } = {};

    if (name && typeof name === 'string') {
      const trimmedName = name.trim();
      if (trimmedName.length < 2) {
        return NextResponse.json({ error: 'Name must be at least 2 characters' }, { status: 400 });
      }
      updateData.name = trimmedName;
    }

    // Changing password
    if (newPassword) {
      if (typeof newPassword !== 'string' || newPassword.length < 8) {
        return NextResponse.json({ error: 'New password must be at least 8 characters' }, { status: 400 });
      }

      // If account has an existing password, current password MUST be verified
      if (admin.passwordHash) {
        if (!currentPassword) {
          return NextResponse.json({ error: 'Current password is required to set a new password' }, { status: 400 });
        }
        const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
        const failedAttempts = await prisma.otpRateLimit.count({
          where: {
            email: `adminpwdchange:${payload.adminId}`,
            createdAt: { gte: fifteenMinutesAgo },
          },
        });
        if (failedAttempts >= 5) {
          return NextResponse.json(
            { error: 'Too many incorrect password attempts. Please wait 15 minutes before trying again.' },
            { status: 429 }
          );
        }

        const matches = await bcrypt.compare(currentPassword, admin.passwordHash);
        if (!matches) {
          await prisma.otpRateLimit.create({
            data: { email: `adminpwdchange:${payload.adminId}`, ip: null },
          });
          return NextResponse.json({ error: 'Current password is incorrect' }, { status: 400 });
        }

        await prisma.otpRateLimit.deleteMany({
          where: { email: `adminpwdchange:${payload.adminId}` },
        });
      }

      updateData.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    // Persist changes to database
    const updated = await prisma.user.update({
      where: { id: admin.id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        createdAt: true,
      },
    });

    // Refresh JWT if name changed
    const newToken = signAdminToken({
      adminId: updated.id,
      email: updated.email || admin.email || '',
      name: updated.name,
      role: 'ADMIN',
    });

    const response = NextResponse.json({
      success: true,
      message: 'Profile updated successfully in database',
      admin: updated,
    });

    response.cookies.set('admin_auth_token', newToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
    });

    return response;
  } catch (err) {
    console.error('[PATCH /api/admin/profile]', err);
    return NextResponse.json({ error: 'Internal server error updating profile' }, { status: 500 });
  }
}
