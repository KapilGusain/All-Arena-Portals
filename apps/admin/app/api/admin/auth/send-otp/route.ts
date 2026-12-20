import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import crypto from 'crypto';
import { sendAdminOtpEmail } from '@/lib/email';
import { ensureAdminUser } from '@/lib/admin-user';

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();
    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Valid email address is required' }, { status: 400 });
    }

    const trimmedEmail = email.trim().toLowerCase();

    // Ensure default admin user is seeded if needed
    await ensureAdminUser();

    // Verify this is an actual ADMIN user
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

    // Rate limiting: 60s cooldown + max 5 OTP requests per 10 minutes
    const cooldownWindow = new Date(Date.now() - 60 * 1000);
    const recentCooldown = await prisma.otpRateLimit.findFirst({
      where: {
        email: trimmedEmail,
        createdAt: { gte: cooldownWindow },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (recentCooldown) {
      const elapsed = Math.floor((Date.now() - new Date(recentCooldown.createdAt).getTime()) / 1000);
      const retryAfter = Math.max(1, 60 - elapsed);
      return NextResponse.json(
        { error: `Please wait ${retryAfter} seconds before requesting a new code.`, retryAfter },
        { status: 429 }
      );
    }

    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    const recentRequests = await prisma.otpRateLimit.count({
      where: {
        email: trimmedEmail,
        createdAt: { gte: tenMinutesAgo },
      },
    });

    if (recentRequests >= 5) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please wait 10 minutes before trying again.', locked: true },
        { status: 429 }
      );
    }

    // Record attempt for rate limiting
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    await prisma.otpRateLimit.create({
      data: {
        email: trimmedEmail,
        ip,
      },
    });

    // Invalidate existing active OTPs for this email
    await prisma.emailOtp.updateMany({
      where: {
        email: trimmedEmail,
        verified: false,
        scope: 'ADMIN',
      },
      data: {
        verified: true, // expire old ones
      },
    });

    // Generate secure 6-digit OTP
    const otp = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    await prisma.emailOtp.create({
      data: {
        email: trimmedEmail,
        otp,
        expiresAt,
        verified: false,
        scope: 'ADMIN',
      },
    });

    // Send email
    const emailResult = await sendAdminOtpEmail(trimmedEmail, otp);
    if (!emailResult.success) {
      return NextResponse.json(
        { error: `Failed to deliver email: ${emailResult.error}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Verification code sent to ${trimmedEmail}`,
      cooldownSeconds: 60,
    });
  } catch (err) {
    console.error('[POST /api/admin/auth/send-otp]', err);
    return NextResponse.json({ error: 'Internal server error sending OTP' }, { status: 500 });
  }
}
