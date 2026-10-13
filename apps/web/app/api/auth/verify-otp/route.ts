import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { signToken } from '@/lib/jwt';

const MAX_VERIFY_ATTEMPTS = 3;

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

    // ── Fetch latest unverified OTP ───────────────────────────────────────────
    const otpRecord = await prisma.emailOtp.findFirst({
      where: { email: trimmedEmail, verified: false },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord) {
      return NextResponse.json(
        { error: 'No active verification code found for this email. Please request a new code.' },
        { status: 400 }
      );
    }

    // ── Expiry check ──────────────────────────────────────────────────────────
    if (new Date(otpRecord.expiresAt) < now) {
      await prisma.emailOtp.update({ where: { id: otpRecord.id }, data: { verified: true } });
      return NextResponse.json(
        { error: 'Verification code has expired (5-minute limit). Please request a new code.' },
        { status: 400 }
      );
    }

    // ── Brute-force guard ─────────────────────────────────────────────────────
    if (otpRecord.attempts >= MAX_VERIFY_ATTEMPTS) {
      await prisma.emailOtp.update({ where: { id: otpRecord.id }, data: { verified: true } });
      return NextResponse.json(
        { error: 'Too many incorrect attempts. This code is now void. Please request a new code.' },
        { status: 400 }
      );
    }

    // ── Match code ────────────────────────────────────────────────────────────
    if (otpRecord.otp !== cleanOtp) {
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

    // ── Consume OTP ───────────────────────────────────────────────────────────
    await prisma.emailOtp.update({ where: { id: otpRecord.id }, data: { verified: true } });

    // ── Resolve user ──────────────────────────────────────────────────────────
    let user = await prisma.user.findUnique({ where: { email: trimmedEmail } });

    if (purpose === 'register') {
      // Registration flow: user already created, just mark email as verified
      if (!user) {
        return NextResponse.json(
          { error: 'Account not found. Please register again.' },
          { status: 404 }
        );
      }
      user = await prisma.user.update({
        where: { id: user.id },
        data: { emailVerified: true },
      });
    } else {
      // OTP login / forgot-password flow: upsert user
      const cleanPhone = phone ? phone.replace(/\D/g, '') : '';
      const trimmedName = name?.trim() || (user?.name ?? `Player ${cleanPhone.slice(-4)}`);

      if (user) {
        // Existing user — just log them in (do not overwrite password)
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            emailVerified: true,
            ...(phone && cleanPhone.length >= 10 ? { phone: cleanPhone } : {}),
          },
        });
      } else {
        // New user created via OTP (no password set)
        if (cleanPhone.length < 10) {
          return NextResponse.json({ error: 'Valid 10-digit phone number is required' }, { status: 400 });
        }
        user = await prisma.user.create({
          data: {
            name: trimmedName,
            email: trimmedEmail,
            phone: cleanPhone,
            emailVerified: true,
            role: 'USER',
          },
        });
      }
    }

    // ── Sign JWT ──────────────────────────────────────────────────────────────
    const token = signToken({
      userId: user.id,
      phone: user.phone,
      email: user.email,
      name: user.name,
      role: user.role,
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
      maxAge: 30 * 24 * 60 * 60,
      path: '/',
    });

    return response;
  } catch (err) {
    console.error('[POST /api/auth/verify-otp]', err);
    return NextResponse.json({ error: 'Internal server error during verification' }, { status: 500 });
  }
}
