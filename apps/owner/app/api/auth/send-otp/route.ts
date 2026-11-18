import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import crypto from 'crypto';
import { sendOtpEmail } from '@/lib/email';

const COOLDOWN_SECONDS = 60;
const MAX_ATTEMPTS_PER_DAY = 3;
const OTP_EXPIRY_MINUTES = 5;

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || '127.0.0.1';
}

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email?.trim())
      return NextResponse.json({ error: 'Email address is required' }, { status: 400 });

    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail))
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 });

    // Verify owner exists (OTP login is only for existing owners)
    const owner = await prisma.owner.findUnique({ where: { email: trimmedEmail } });
    if (!owner) {
      return NextResponse.json(
        { error: 'No account found with this email. Please register first.', notFound: true },
        { status: 404 }
      );
    }

    const clientIp = getClientIp(request);
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const cooldownWindow = new Date(now.getTime() - COOLDOWN_SECONDS * 1000);

    // ── Throttle: 1 OTP per 60s per email or IP ───────────────────────────────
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
      return NextResponse.json({ error: `Please wait ${wait} seconds before requesting a new code.`, retryAfter: wait }, { status: 429 });
    }

    // ── Daily cap: 3 per 24h ──────────────────────────────────────────────────
    const [emailCount, ipCount] = await Promise.all([
      prisma.otpRateLimit.count({ where: { email: trimmedEmail, createdAt: { gte: oneDayAgo } } }),
      prisma.otpRateLimit.count({ where: { ip: clientIp, createdAt: { gte: oneDayAgo } } }),
    ]);

    if (emailCount >= MAX_ATTEMPTS_PER_DAY || ipCount >= MAX_ATTEMPTS_PER_DAY) {
      return NextResponse.json(
        { error: 'Daily OTP limit reached (3/3). Please try again tomorrow.', locked: true },
        { status: 429 }
      );
    }

    // ── Generate & store OTP ──────────────────────────────────────────────────
    const otp = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await prisma.emailOtp.updateMany({
      where: { email: trimmedEmail, verified: false, scope: 'OWNER' },
      data: { verified: true },
    });
    await prisma.emailOtp.create({
      data: { email: trimmedEmail, otp, expiresAt, verified: false, attempts: 0, scope: 'OWNER' },
    });
    await prisma.otpRateLimit.create({ data: { email: trimmedEmail, ip: clientIp } });

    const sendResult = await sendOtpEmail(trimmedEmail, otp);
    if (!sendResult.success) {
      return NextResponse.json({ error: sendResult.error || 'Failed to send verification email.' }, { status: 500 });
    }

    const attemptsUsed = emailCount + 1;
    return NextResponse.json({
      success: true,
      message: `Verification code sent to ${trimmedEmail}`,
      expiresInMinutes: OTP_EXPIRY_MINUTES,
      cooldownSeconds: COOLDOWN_SECONDS,
      attemptsUsed,
      remainingAttempts: Math.max(0, MAX_ATTEMPTS_PER_DAY - attemptsUsed),
    });
  } catch (err) {
    console.error('[POST /api/auth/send-otp (owner)]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
