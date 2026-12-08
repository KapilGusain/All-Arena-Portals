import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import crypto from 'crypto';
import { sendOtpEmail } from '@/lib/email';
import { checkOtpRateLimit, recordOtpRateLimit } from '@turf/cache';
import { verifyPendingUserRegToken } from '@/lib/jwt';

const COOLDOWN_SECONDS = 60;
const MAX_ATTEMPTS_PER_DAY = 5;
const OTP_EXPIRY_MINUTES = 2;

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
    const { email } = body;

    // 1. Validate email
    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Valid email address is required' }, { status: 400 });
    }

    const trimmedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 });
    }

    // 2. ── Account existence check ─────────────────────────────────────────────
    // OTP login is ONLY for existing web USER accounts.
    // Owners use the owner portal; Admins use the admin portal.
    const user = await prisma.user.findUnique({
      where: { email: trimmedEmail },
      select: { id: true, role: true, emailVerified: true },
    });

    if (!user) {
      // Allow resending OTP if user has an active pending registration cookie for this email
      const pendingCookie = request.cookies.get('pending_user_reg')?.value;
      const pending = pendingCookie ? verifyPendingUserRegToken(pendingCookie) : null;
      if (!pending || pending.email !== trimmedEmail) {
        // Check if this email belongs to an owner — give a helpful redirect message
        const owner = await prisma.owner.findUnique({
          where: { email: trimmedEmail },
          select: { id: true },
        });
        if (owner) {
          return NextResponse.json(
            {
              error: 'This email is registered as a Turf Owner. Please sign in at the Owner Portal instead.',
              isOwner: true,
            },
            { status: 403 }
          );
        }
        return NextResponse.json(
          {
            error: 'No account found with this email. Please register first.',
            notFound: true,
          },
          { status: 404 }
        );
      }
    }

    // Block admin accounts — they must use the admin portal
    if (user?.role === 'ADMIN') {
      return NextResponse.json(
        {
          error: 'Administrator accounts must sign in via the Admin Portal.',
          isAdmin: true,
        },
        { status: 403 }
      );
    }

    const clientIp = getClientIp(request);
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const cooldownWindow = new Date(now.getTime() - COOLDOWN_SECONDS * 1000);

    // 3. Strict Request Throttling & Daily Cap (Valkey first, MySQL fallback)
    const valkeyCheck = await checkOtpRateLimit({
      scope: 'USER',
      email: trimmedEmail,
      ip: clientIp,
      cooldownSeconds: COOLDOWN_SECONDS,
      maxAttemptsPerDay: MAX_ATTEMPTS_PER_DAY,
    });

    let emailDailyCount = 0;

    if (valkeyCheck.handledByCache) {
      if (!valkeyCheck.allowed) {
        if (valkeyCheck.dailyLimitReached) {
          return NextResponse.json(
            {
              error: `Daily verification limit reached (${valkeyCheck.emailDailyCount}/${MAX_ATTEMPTS_PER_DAY}). Please try again tomorrow.`,
              locked: true,
              dailyLimitReached: true,
            },
            { status: 429 }
          );
        }
        return NextResponse.json(
          {
            error: `Please wait ${valkeyCheck.retryAfter} seconds before requesting a new code.`,
            retryAfter: valkeyCheck.retryAfter,
          },
          { status: 429 }
        );
      }
      emailDailyCount = valkeyCheck.emailDailyCount ?? 0;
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

      const [dbEmailCount, ipDailyCount] = await Promise.all([
        prisma.otpRateLimit.count({
          where: { email: trimmedEmail, createdAt: { gte: oneDayAgo } },
        }),
        prisma.otpRateLimit.count({
          where: { ip: clientIp, createdAt: { gte: oneDayAgo } },
        }),
      ]);

      emailDailyCount = dbEmailCount;
      if (emailDailyCount > MAX_ATTEMPTS_PER_DAY || ipDailyCount > MAX_ATTEMPTS_PER_DAY) {
        return NextResponse.json(
          {
            error: `Daily verification limit reached (${emailDailyCount}/${MAX_ATTEMPTS_PER_DAY}). Please try again tomorrow.`,
            locked: true,
            dailyLimitReached: true,
          },
          { status: 429 }
        );
      }
    }

    // 5. Generate cryptographically secure 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);

    // 6. Invalidate existing active OTPs for this email
    await prisma.emailOtp.updateMany({
      where: { email: trimmedEmail, verified: false, scope: 'USER' },
      data: { verified: true },
    });

    // 7. Store new OTP in DB with strict expiration window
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

    // 8. Log rate limit attempt (Valkey first, MySQL fallback)
    const recordedInValkey = await recordOtpRateLimit({
      scope: 'USER',
      email: trimmedEmail,
      ip: clientIp,
      cooldownSeconds: COOLDOWN_SECONDS,
    });
    if (!recordedInValkey) {
      await prisma.otpRateLimit.create({
        data: {
          email: trimmedEmail,
          ip: clientIp,
        },
      });
    }

    // 9. Dispatch OTP via email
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
