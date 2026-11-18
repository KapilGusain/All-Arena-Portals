import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import crypto from 'crypto';
import { sendOtpEmail } from '@/lib/email';

const COOLDOWN_SECONDS = 60;
const MAX_ATTEMPTS_PER_DAY = 5;
const OTP_EXPIRY_MINUTES = 5;

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.headers.get('x-real-ip') || '127.0.0.1';
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, phone, name } = body;

    // 1. Validation
    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Valid email address is required' }, { status: 400 });
    }

    const trimmedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 });
    }

    if (!phone || typeof phone !== 'string') {
      return NextResponse.json({ error: 'Mobile phone number is required' }, { status: 400 });
    }

    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      return NextResponse.json({ error: 'Please enter a valid 10-digit phone number' }, { status: 400 });
    }

    const clientIp = getClientIp(request);
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const cooldownWindow = new Date(now.getTime() - COOLDOWN_SECONDS * 1000);

    // 2. Strict Request Throttling: Max 1 OTP every 60s per email or IP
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
      const elapsedSeconds = Math.floor((now.getTime() - new Date(recentRequest.createdAt).getTime()) / 1000);
      const waitSeconds = Math.max(1, COOLDOWN_SECONDS - elapsedSeconds);
      return NextResponse.json(
        {
          error: `Please wait ${waitSeconds} seconds before requesting a new code.`,
          retryAfter: waitSeconds,
        },
        { status: 429 }
      );
    }

    // 3. App-Level Daily Maximums: Max 5 OTP requests per 24 hours per email or IP
    const [emailDailyCount, ipDailyCount] = await Promise.all([
      prisma.otpRateLimit.count({
        where: { email: trimmedEmail, createdAt: { gte: oneDayAgo } },
      }),
      prisma.otpRateLimit.count({
        where: { ip: clientIp, createdAt: { gte: oneDayAgo } },
      }),
    ]);

    if (emailDailyCount > MAX_ATTEMPTS_PER_DAY || ipDailyCount > MAX_ATTEMPTS_PER_DAY) {
      return NextResponse.json(
        {
          error: `Daily verification limit reached (${emailDailyCount}/${MAX_ATTEMPTS_PER_DAY}). To protect security and system quota, please try again tomorrow.`,
          locked: true,
          dailyLimitReached: true,
        },
        { status: 429 }
      );
    }

    // 4. Generate cryptographically secure 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);

    // 5. Invalidate existing active OTPs for this email
    await prisma.emailOtp.updateMany({
      where: { email: trimmedEmail, verified: false, scope: 'USER' },
      data: { verified: true }, // mark previous OTPs as consumed so only latest is valid
    });

    // 6. Store new OTP in DB with strict 5-min expiration window
    await prisma.emailOtp.create({
      data: {
        email: trimmedEmail,
        otp,
        expiresAt,
        verified: false,
        attempts: 0,
        scope: 'USER',
      },
    });

    // 7. Log rate limit attempt
    await prisma.otpRateLimit.create({
      data: {
        email: trimmedEmail,
        ip: clientIp,
      },
    });

    // 8. Dispatch OTP via Resend
    const sendResult = await sendOtpEmail(trimmedEmail, otp);
    if (!sendResult.success) {
      return NextResponse.json(
        { error: sendResult.error || 'Failed to send verification email. Please try again.' },
        { status: 500 }
      );
    }

    const attemptsUsed = emailDailyCount + 1;
    const remainingAttempts = Math.max(0, MAX_ATTEMPTS_PER_DAY - attemptsUsed);

    return NextResponse.json({
      success: true,
      message: `Verification code sent to ${trimmedEmail}`,
      expiresInMinutes: OTP_EXPIRY_MINUTES,
      cooldownSeconds: COOLDOWN_SECONDS,
      attemptsUsed,
      remainingAttempts,
      maxDailyAttempts: MAX_ATTEMPTS_PER_DAY,
    });
  } catch (err) {
    console.error('[POST /api/auth/send-otp]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
