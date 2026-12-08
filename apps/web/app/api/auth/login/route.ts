import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { signToken } from '@/lib/jwt';

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || '127.0.0.1';
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    // ── Validate inputs ───────────────────────────────────────────────────────
    if (!email?.trim()) {
      return NextResponse.json({ error: 'Email address is required' }, { status: 400 });
    }

    if (!password) {
      return NextResponse.json({ error: 'Password is required' }, { status: 400 });
    }

    const trimmedEmail = email.trim().toLowerCase();

    // ── Look up the user ──────────────────────────────────────────────────────
    const user = await prisma.user.findUnique({
      where: { email: trimmedEmail },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        passwordHash: true,
        emailVerified: true,
        role: true,
        tokenVersion: true,
      },
    });

    // User not found — tell them to register first
    if (!user) {
      return NextResponse.json(
        {
          error: 'No account found with this email address. Please register first.',
          notFound: true,
        },
        { status: 404 }
      );
    }

    // User found but has no password (old/OTP-only account) — guide to OTP login
    if (!user.passwordHash) {
      return NextResponse.json(
        {
          error: 'This account does not have a password set. Please use OTP login instead.',
          useOtp: true,
        },
        { status: 400 }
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

    // ── Brute-force protection ─────────────────────────────────────────────────
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
    const failedAttempts = await prisma.otpRateLimit.count({
      where: {
        email: `login:${trimmedEmail}`,
        createdAt: { gte: fifteenMinutesAgo },
      },
    });

    if (failedAttempts >= 5) {
      return NextResponse.json(
        { error: 'Too many failed login attempts. Please wait 15 minutes before trying again.' },
        { status: 429 }
      );
    }

    // ── Verify password ───────────────────────────────────────────────────────
    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      // Log failed attempt
      await prisma.otpRateLimit.create({
        data: { email: `login:${trimmedEmail}`, ip: getClientIp(request) },
      });
      return NextResponse.json(
        { error: 'Incorrect password. Please try again or use OTP login.' },
        { status: 401 }
      );
    }

    // Clear failed login attempts on success
    await prisma.otpRateLimit.deleteMany({
      where: { email: `login:${trimmedEmail}` },
    });

    if (!user.emailVerified) {
      return NextResponse.json(
        { error: 'Please verify your email address before logging in.', unverified: true, email: user.email },
        { status: 403 }
      );
    }

    // ── Issue JWT ─────────────────────────────────────────────────────────────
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
      message: 'Logged in successfully!',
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
      maxAge: 10 * 24 * 60 * 60, // 10 days (matches JWT expiry)
      path: '/',
    });

    return response;
  } catch (err) {
    console.error('[POST /api/auth/login]', err);
    return NextResponse.json({ error: 'Login failed. Please try again.' }, { status: 500 });
  }
}
