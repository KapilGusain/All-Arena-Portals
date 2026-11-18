import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { signAdminToken } from '@/lib/jwt';
import { ensureAdminUser } from '@/lib/admin-user';

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const trimmedEmail = email.trim().toLowerCase();

    // Ensure default admin exists if DB has no admin yet
    await ensureAdminUser();

    // Find admin user in database
    const admin = await prisma.user.findFirst({
      where: {
        email: trimmedEmail,
        role: 'ADMIN',
      },
    });

    if (!admin) {
      return NextResponse.json(
        { error: 'No administrator account found with this email address.' },
        { status: 404 }
      );
    }

    if (!admin.passwordHash) {
      return NextResponse.json(
        { error: 'This admin account has no password set. Please use OTP login.' },
        { status: 400 }
      );
    }

    // ── Brute-force protection ─────────────────────────────────────────────────
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
    const failedAttempts = await prisma.otpRateLimit.count({
      where: {
        email: `adminlogin:${trimmedEmail}`,
        createdAt: { gte: fifteenMinutesAgo },
      },
    });

    if (failedAttempts >= 5) {
      return NextResponse.json(
        { error: 'Too many failed login attempts. Please wait 15 minutes before trying again.' },
        { status: 429 }
      );
    }

    const isValid = await bcrypt.compare(password, admin.passwordHash);
    if (!isValid) {
      // Log failed attempt
      await prisma.otpRateLimit.create({
        data: { email: `adminlogin:${trimmedEmail}`, ip: null },
      });
      return NextResponse.json(
        { error: 'Invalid password. Please check your credentials.' },
        { status: 401 }
      );
    }

    // Clear failed login attempts on success
    await prisma.otpRateLimit.deleteMany({
      where: { email: `adminlogin:${trimmedEmail}` },
    });

    const token = signAdminToken({
      adminId: admin.id,
      email: admin.email || trimmedEmail,
      name: admin.name,
      role: 'ADMIN',
    });

    const session = {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      phone: admin.phone,
      role: admin.role,
    };

    const response = NextResponse.json({ success: true, admin: session });
    response.cookies.set('admin_auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
    });

    return response;
  } catch (err) {
    console.error('[POST /api/admin/auth/login]', err);
    return NextResponse.json({ error: 'Internal server error during login' }, { status: 500 });
  }
}
