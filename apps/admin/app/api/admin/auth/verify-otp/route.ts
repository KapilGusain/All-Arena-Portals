import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { getAdminCookieOptions, signAdminToken } from '@/lib/jwt';
import { ensureAdminUser } from '@/lib/admin-user';

function safeOtpEqual(expected: string, actual: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  try {
    const { email, otp } = await request.json();
    if (!email || !otp) {
      return NextResponse.json({ error: 'Email and verification code are required' }, { status: 400 });
    }

    const trimmedEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();

    // Find the latest pending OTP record
    const otpRecord = await prisma.emailOtp.findFirst({
      where: {
        email: trimmedEmail,
        verified: false,
        scope: 'ADMIN',
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    if (!otpRecord) {
      return NextResponse.json(
        { error: 'No verification code was requested for this email. Please request a new code.' },
        { status: 400 }
      );
    }

    // Check expiry
    if (new Date() > otpRecord.expiresAt) {
      await prisma.emailOtp.update({
        where: { id: otpRecord.id },
        data: { verified: true },
      });
      return NextResponse.json(
        { error: 'This verification code has expired. Please request a new code.' },
        { status: 400 }
      );
    }

    // Check attempts limit
    if (otpRecord.attempts >= 5) {
      await prisma.emailOtp.update({
        where: { id: otpRecord.id },
        data: { verified: true },
      });
      return NextResponse.json(
        { error: 'Too many incorrect attempts. Please request a new code.' },
        { status: 400 }
      );
    }

    // Validate code (timing-safe)
    if (!safeOtpEqual(otpRecord.otp, cleanOtp)) {
      await prisma.emailOtp.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      const remaining = 5 - (otpRecord.attempts + 1);
      return NextResponse.json(
        { error: `Incorrect code. ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.` },
        { status: 400 }
      );
    }

    // Mark verified
    await prisma.emailOtp.update({
      where: { id: otpRecord.id },
      data: { verified: true },
    });

    // Ensure default admin exists if needed
    await ensureAdminUser();

    // Find admin user
    const admin = await prisma.user.findFirst({
      where: {
        email: trimmedEmail,
        role: 'ADMIN',
      },
    });

    if (!admin) {
      return NextResponse.json(
        { error: 'No administrator account found with this email.' },
        { status: 404 }
      );
    }

    const token = signAdminToken({
      adminId: admin.id,
      email: admin.email || trimmedEmail,
      name: admin.name,
      role: 'ADMIN',
      tokenVersion: admin.tokenVersion,
    });

    const session = {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      phone: admin.phone,
      role: admin.role,
    };

    const response = NextResponse.json({ success: true, admin: session });
    response.cookies.set('admin_auth_token', token, getAdminCookieOptions(request, 7 * 24 * 60 * 60));

    return response;
  } catch (err) {
    console.error('[POST /api/admin/auth/verify-otp]', err);
    return NextResponse.json({ error: 'Internal server error verifying OTP' }, { status: 500 });
  }
}
