import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { signToken, verifyPendingUserRegToken } from '@/lib/jwt';
import { invalidateAdminStats } from '@turf/cache';

const MAX_VERIFY_ATTEMPTS = 5;

function safeOtpEqual(expected: string, actual: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    // `purpose` is either "register" (email verification after signup) or "login" (OTP-based login / forgot password)
    const { email, otp, phone, name, purpose } = body;

    if (!email || !otp) {
      return NextResponse.json({ error: 'Email and 6-digit verification code are required' }, { status: 400 });
    }

    const trimmedEmail = email.trim().toLowerCase();
    const cleanOtp = otp.toString().trim();
    const now = new Date();

    //  Fetch latest unverified OTP 
    const otpRecord = await prisma.emailOtp.findFirst({
      where: { email: trimmedEmail, verified: false, scope: 'USER' },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord) {
      return NextResponse.json(
        { error: 'No active verification code found for this email. Please request a new code.' },
        { status: 400 }
      );
    }

    // Expiry check 
    if (new Date(otpRecord.expiresAt) < now) {
      await prisma.emailOtp.update({ where: { id: otpRecord.id }, data: { verified: true } });
      return NextResponse.json(
        { error: 'Verification code has expired (5-minute limit). Please request a new code.' },
        { status: 400 }
      );
    }

    // Brute-force guard 
    if (otpRecord.attempts >= MAX_VERIFY_ATTEMPTS) {
      await prisma.emailOtp.update({ where: { id: otpRecord.id }, data: { verified: true } });
      return NextResponse.json(
        { error: 'Too many incorrect attempts. This code is now void. Please request a new code.' },
        { status: 400 }
      );
    }

    //  Match code (timing-safe)
    if (!safeOtpEqual(otpRecord.otp, cleanOtp)) {
      const updatedAttempts = otpRecord.attempts + 1;
      await prisma.emailOtp.update({ where: { id: otpRecord.id }, data: { attempts: updatedAttempts } });
      const remaining = Math.max(0, MAX_VERIFY_ATTEMPTS - updatedAttempts);
      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `Invalid code. ${remaining} attempt${remaining > 1 ? 's' : ''} remaining before code expires.`
              : 'Invalid code. Attempt limit reached. Please request a new code.',
        },
        { status: 400 }
      );
    }

    // ── Consume OTP
    await prisma.emailOtp.update({ where: { id: otpRecord.id }, data: { verified: true } });

    //  Resolve user
    let user = await prisma.user.findUnique({ where: { email: trimmedEmail } });

    if (purpose === 'register') {
      if (user) {
        return NextResponse.json(
          { error: 'An account with this email already exists. Please login instead.' },
          { status: 409 }
        );
      }

      const pendingCookie = request.cookies.get('pending_user_reg')?.value;
      const pending = pendingCookie ? verifyPendingUserRegToken(pendingCookie) : null;
      if (!pending || pending.email !== trimmedEmail) {
        return NextResponse.json(
          { error: 'Registration session expired. Please register again.' },
          { status: 400 }
        );
      }

      const existingPhone = await prisma.user.findUnique({ where: { phone: pending.phone } });
      if (existingPhone) {
        return NextResponse.json(
          { error: 'An account with this phone number already exists. Please login instead.' },
          { status: 409 }
        );
      }

      try {
        user = await prisma.user.create({
          data: {
            name: pending.name,
            email: pending.email,
            phone: pending.phone,
            passwordHash: pending.passwordHash,
            emailVerified: true,
            role: 'USER',
          },
        });
      } catch (createErr: unknown) {
        const isUnique =
          typeof createErr === 'object' &&
          createErr !== null &&
          'code' in createErr &&
          (createErr as { code?: string }).code === 'P2002';
        if (isUnique) {
          return NextResponse.json(
            { error: 'An account with this email or phone already exists. Please login instead.' },
            { status: 409 }
          );
        }
        throw createErr;
      }

      await invalidateAdminStats();
    } else {
      // ── OTP login flow: account must already exist ──────────────────────────
      if (!user) {
        return NextResponse.json(
          {
            error: 'No account found with this email. Please register first.',
            notFound: true,
          },
          { status: 404 }
        );
      }

      // Block admin accounts from logging in via web portal
      if (user.role === 'ADMIN') {
        return NextResponse.json(
          {
            error: 'Administrator accounts must sign in via the Admin Portal.',
            isAdmin: true,
          },
          { status: 403 }
        );
      }

      // Log them in — keep existing data, just mark email verified
      user = await prisma.user.update({
        where: { id: user.id },
        data: { emailVerified: true },
      });
    }

    //  Sign JWT
    const token = signToken({
      userId: user.id,
      phone: user.phone,
      email: user.email,
      name: user.name,
      role: user.role,
      tokenVersion: user.tokenVersion,
    });

    const response = NextResponse.json({
      success: true,
      message: purpose === 'register' ? 'Email verified! Account is ready.' : 'Logged in successfully via OTP!',
      token,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
      },
    });

    response.cookies.set('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 10 * 24 * 60 * 60,
      path: '/',
    });

    if (purpose === 'register') {
      response.cookies.set('pending_user_reg', '', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 0,
        path: '/',
      });
    }

    return response;
  } catch (err) {
    console.error('[POST /api/auth/verify-otp]', err);
    return NextResponse.json({ error: 'Internal server error during verification' }, { status: 500 });
  }
}
