import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { sendOtpEmail } from '@/lib/email';

const SALT_ROUNDS = 12;
const OTP_EXPIRY_MINUTES = 5;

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
      // If the account has no password (guest booking account), allow claiming it
      if (!existingPhone.passwordHash) {
        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
        await prisma.user.update({
          where: { id: existingPhone.id },
          data: {
            name: name.trim(),
            email: trimmedEmail,
            passwordHash,
            emailVerified: false,
          },
        });

        // Issue OTP for email verification
        const otp = crypto.randomInt(100000, 1000000).toString();
        const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

        await prisma.emailOtp.updateMany({
          where: { email: trimmedEmail, verified: false, scope: 'USER' },
          data: { verified: true },
        });

        await prisma.emailOtp.create({
          data: { email: trimmedEmail, otp, expiresAt, verified: false, attempts: 0, scope: 'USER' },
        });

        await prisma.otpRateLimit.create({
          data: { email: trimmedEmail, ip: null },
        });

        const emailResult = await sendOtpEmail(trimmedEmail, otp);
        if (!emailResult.success) {
          console.warn('[register] OTP email failed:', emailResult.error);
        }

        return NextResponse.json({
          success: true,
          message: `Account claimed! Verification code sent to ${trimmedEmail}.`,
          email: trimmedEmail,
          expiresInMinutes: OTP_EXPIRY_MINUTES,
        });
      }

      return NextResponse.json(
        { error: 'An account with this phone number already exists. Please login instead.' },
        { status: 409 }
      );
    }

    // ── Hash password ─────────────────────────────────────────────────────────
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // ── Create user (emailVerified = false until OTP confirmed) ───────────────
    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: trimmedEmail,
        phone: cleanPhone,
        passwordHash,
        emailVerified: false,
        role: 'USER',
      },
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

    // Log rate limit entry
    await prisma.otpRateLimit.create({
      data: { email: trimmedEmail, ip: null },
    });

    // Send OTP email (non-blocking failure — user registered, they can resend)
    const emailResult = await sendOtpEmail(trimmedEmail, otp);
    if (!emailResult.success) {
      console.warn('[register] OTP email failed:', emailResult.error);
    }

    return NextResponse.json({
      success: true,
      message: `Account created! A verification code has been sent to ${trimmedEmail}.`,
      userId: user.id,
      email: trimmedEmail,
      expiresInMinutes: OTP_EXPIRY_MINUTES,
    });
  } catch (err) {
    console.error('[POST /api/auth/register]', err);
    return NextResponse.json({ error: 'Failed to register. Please try again.' }, { status: 500 });
  }
}
