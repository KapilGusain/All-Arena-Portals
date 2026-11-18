import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { sendOtpEmail } from '@/lib/email';

const SALT_ROUNDS = 12;
const OTP_EXPIRY_MINUTES = 5;

export async function POST(request: NextRequest) {
  try {
    const { name, email, phone, password } = await request.json();

    // ── Validate ──────────────────────────────────────────────────────────────
    if (!name?.trim()) return NextResponse.json({ error: 'Full name is required' }, { status: 400 });

    if (!email?.trim()) return NextResponse.json({ error: 'Email address is required' }, { status: 400 });
    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail))
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 });

    if (!phone?.trim()) return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10)
      return NextResponse.json({ error: 'Please enter a valid 10-digit phone number' }, { status: 400 });

    if (!password || password.length < 8)
      return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });

    // ── Duplicate check ───────────────────────────────────────────────────────
    const [byEmail, byPhone] = await Promise.all([
      prisma.owner.findUnique({ where: { email: trimmedEmail } }),
      prisma.owner.findUnique({ where: { phone: cleanPhone } }),
    ]);

    if (byEmail)
      return NextResponse.json({ error: 'An account with this email already exists. Please login instead.', alreadyExists: true }, { status: 409 });
    if (byPhone)
      return NextResponse.json({ error: 'An account with this phone number already exists. Please login instead.', alreadyExists: true }, { status: 409 });

    // ── Hash password & create owner ──────────────────────────────────────────
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    await prisma.owner.create({
      data: {
        name: name.trim(),
        email: trimmedEmail,
        phone: cleanPhone,
        passwordHash,
        emailVerified: false,
        status: 'PENDING',
      },
    });

    // ── Send OTP for email verification ───────────────────────────────────────
    const otp = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await prisma.emailOtp.updateMany({
      where: { email: trimmedEmail, verified: false, scope: 'OWNER' },
      data: { verified: true },
    });
    await prisma.emailOtp.create({
      data: { email: trimmedEmail, otp, expiresAt, verified: false, attempts: 0, scope: 'OWNER' },
    });
    await prisma.otpRateLimit.create({ data: { email: trimmedEmail, ip: null } });

    const emailResult = await sendOtpEmail(trimmedEmail, otp);
    if (!emailResult.success) {
      console.warn('[owner register] OTP email failed:', emailResult.error);
    }

    return NextResponse.json({
      success: true,
      message: `Account created! Verification code sent to ${trimmedEmail}.`,
      email: trimmedEmail,
      expiresInMinutes: OTP_EXPIRY_MINUTES,
    });
  } catch (err) {
    console.error('[POST /api/auth/register (owner)]', err);
    return NextResponse.json({ error: 'Registration failed. Please try again.' }, { status: 500 });
  }
}
