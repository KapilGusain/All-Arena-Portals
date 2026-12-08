import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { sendOtpEmail } from '@/lib/email';
import { signPendingUserRegToken } from '@/lib/jwt';
import { checkOtpRateLimit, recordOtpRateLimit } from '@turf/cache';

const SALT_ROUNDS = 12;
const OTP_EXPIRY_MINUTES = 5;
const COOLDOWN_SECONDS = 60;
const MAX_ATTEMPTS_PER_DAY = 5;

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || '127.0.0.1';
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, phone, password } = body;

    // ── Validate inputs ───────────────────────────────────────────────────────
    if (!name?.trim()) {
      return NextResponse.json({ error: 'Full name is required' }, { status: 400 });
    }

    if (!email?.trim()) {
      return NextResponse.json({ error: 'Email address is required' }, { status: 400 });
    }

    const trimmedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 });
    }

    if (!phone?.trim()) {
      return NextResponse.json({ error: 'Mobile number is required' }, { status: 400 });
    }

    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      return NextResponse.json({ error: 'Please enter a valid 10-digit phone number' }, { status: 400 });
    }

    if (!password || typeof password !== 'string' || password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters long' }, { status: 400 });
    }

    // ── Check for duplicate email or phone ────────────────────────────────────
    const [existingEmail, existingPhone] = await Promise.all([
      prisma.user.findUnique({ where: { email: trimmedEmail } }),
      prisma.user.findUnique({ where: { phone: cleanPhone } }),
    ]);

    if (existingEmail) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please login instead.' },
        { status: 409 }
      );
    }

    if (existingPhone) {
      return NextResponse.json(
        { error: 'An account with this phone number already exists. Please login instead.' },
        { status: 409 }
      );
    }

    // ── Rate limit OTP sends ──────────────────────────────────────────────────
    const clientIp = getClientIp(request);
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const cooldownWindow = new Date(now.getTime() - COOLDOWN_SECONDS * 1000);

    const valkeyCheck = await checkOtpRateLimit({
      scope: 'USER',
      email: trimmedEmail,
      ip: clientIp,
      cooldownSeconds: COOLDOWN_SECONDS,
      maxAttemptsPerDay: MAX_ATTEMPTS_PER_DAY,
    });

    if (valkeyCheck.handledByCache) {
      if (!valkeyCheck.allowed) {
        return NextResponse.json(
          {
            error: valkeyCheck.dailyLimitReached
              ? 'Daily verification limit reached. Please try again tomorrow.'
              : `Please wait ${valkeyCheck.retryAfter} seconds before requesting a new code.`,
            retryAfter: valkeyCheck.retryAfter,
            locked: valkeyCheck.dailyLimitReached,
          },
          { status: 429 }
        );
      }
    } else {
      const recentRequest = await prisma.otpRateLimit.findFirst({
        where: {
          OR: [
            { email: trimmedEmail, createdAt: { gte: cooldownWindow } },
            { ip: clientIp, createdAt: { gte: cooldownWindow } },
          ],
        },
        orderBy: { createdAt: 'desc' },
      });
      if (recentRequest) {
        const elapsed = Math.floor((now.getTime() - new Date(recentRequest.createdAt).getTime()) / 1000);
        const wait = Math.max(1, COOLDOWN_SECONDS - elapsed);
        return NextResponse.json(
          { error: `Please wait ${wait} seconds before requesting a new code.`, retryAfter: wait },
          { status: 429 }
        );
      }
      const [dbEmailCount, ipDailyCount] = await Promise.all([
        prisma.otpRateLimit.count({ where: { email: trimmedEmail, createdAt: { gte: oneDayAgo } } }),
        prisma.otpRateLimit.count({ where: { ip: clientIp, createdAt: { gte: oneDayAgo } } }),
      ]);
      if (dbEmailCount >= MAX_ATTEMPTS_PER_DAY || ipDailyCount >= MAX_ATTEMPTS_PER_DAY) {
        return NextResponse.json(
          { error: 'Daily verification limit reached. Please try again tomorrow.', locked: true },
          { status: 429 }
        );
      }
    }

    // ── Hash password (do NOT create User row until OTP is verified) ──────────
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const pendingToken = signPendingUserRegToken({
      name: name.trim(),
      email: trimmedEmail,
      phone: cleanPhone,
      passwordHash,
    });

    // ── Issue OTP for email verification ──────────────────────────────────────
    const otp = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    // Invalidate any prior OTPs for this email
    await prisma.emailOtp.updateMany({
      where: { email: trimmedEmail, verified: false, scope: 'USER' },
      data: { verified: true },
    });

    await prisma.emailOtp.create({
      data: { email: trimmedEmail, otp, expiresAt, verified: false, attempts: 0, scope: 'USER' },
    });

    const recordedInValkey = await recordOtpRateLimit({
      scope: 'USER',
      email: trimmedEmail,
      ip: clientIp,
      cooldownSeconds: COOLDOWN_SECONDS,
    });
    if (!recordedInValkey) {
      await prisma.otpRateLimit.create({
        data: { email: trimmedEmail, ip: clientIp },
      });
    }

    const emailResult = await sendOtpEmail(trimmedEmail, otp);
    if (!emailResult.success) {
      return NextResponse.json(
        { error: emailResult.error || 'Failed to send verification email. Please try again.' },
        { status: 500 }
      );
    }

    const response = NextResponse.json({
      success: true,
      message: `Verification code sent to ${trimmedEmail}. Complete verification to create your account.`,
      email: trimmedEmail,
      expiresInMinutes: OTP_EXPIRY_MINUTES,
    });

    response.cookies.set('pending_user_reg', pendingToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60,
      path: '/',
    });

    return response;
  } catch (err) {
    console.error('[POST /api/auth/register]', err);
    return NextResponse.json({ error: 'Failed to register. Please try again.' }, { status: 500 });
  }
}
