import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { signOwnerToken, verifyPendingOwnerRegToken } from '@/lib/jwt';
import { invalidateAdminStats } from '@turf/cache';

const MAX_VERIFY_ATTEMPTS = 3;

function safeOtpEqual(expected: string, actual: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  try {
    const { email, otp, purpose } = await request.json();
    // purpose: 'register' | 'login'

    if (!email || !otp)
      return NextResponse.json({ error: 'Email and verification code are required' }, { status: 400 });

    const trimmedEmail = email.trim().toLowerCase();
    const cleanOtp = otp.toString().trim();
    const now = new Date();

    // ── Get latest unverified OTP ─────────────────────────────────────────────
    const otpRecord = await prisma.emailOtp.findFirst({
      where: { email: trimmedEmail, verified: false, scope: 'OWNER' },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord) {
      return NextResponse.json({ error: 'No active verification code. Please request a new one.' }, { status: 400 });
    }

    // ── Expiry ────────────────────────────────────────────────────────────────
    if (new Date(otpRecord.expiresAt) < now) {
      await prisma.emailOtp.update({ where: { id: otpRecord.id }, data: { verified: true } });
      return NextResponse.json({ error: 'Verification code expired. Please request a new one.' }, { status: 400 });
    }

    // ── Brute-force guard ─────────────────────────────────────────────────────
    if (otpRecord.attempts >= MAX_VERIFY_ATTEMPTS) {
      await prisma.emailOtp.update({ where: { id: otpRecord.id }, data: { verified: true } });
      return NextResponse.json({ error: 'Too many incorrect attempts. Please request a new code.' }, { status: 400 });
    }

    // ── Match ─────────────────────────────────────────────────────────────────
    if (!safeOtpEqual(otpRecord.otp, cleanOtp)) {
      const updated = otpRecord.attempts + 1;
      await prisma.emailOtp.update({ where: { id: otpRecord.id }, data: { attempts: updated } });
      const remaining = Math.max(0, MAX_VERIFY_ATTEMPTS - updated);
      return NextResponse.json({
        error: remaining > 0
          ? `Invalid code. ${remaining} attempt${remaining > 1 ? 's' : ''} remaining.`
          : 'Invalid code. Attempt limit reached. Please request a new code.',
      }, { status: 400 });
    }

    // ── Consume OTP ───────────────────────────────────────────────────────────
    await prisma.emailOtp.update({ where: { id: otpRecord.id }, data: { verified: true } });

    // ── Resolve or create owner ───────────────────────────────────────────────
    let owner = await prisma.owner.findUnique({
      where: { email: trimmedEmail },
      include: {
        turfs: {
          select: {
            id: true,
            name: true,
            slug: true,
            approvalStatus: true,
            isActive: true,
          },
        },
      },
    });

    if (purpose === 'register') {
      if (owner) {
        return NextResponse.json(
          { error: 'An account with this email already exists. Please login instead.' },
          { status: 409 }
        );
      }

      const pendingCookie = request.cookies.get('pending_owner_reg')?.value;
      const pending = pendingCookie ? verifyPendingOwnerRegToken(pendingCookie) : null;
      if (!pending || pending.email !== trimmedEmail) {
        return NextResponse.json(
          { error: 'Registration session expired. Please submit your registration details again.' },
          { status: 400 }
        );
      }

      const existingPhone = await prisma.owner.findUnique({ where: { phone: pending.phone } });
      if (existingPhone) {
        return NextResponse.json(
          { error: 'An account with this phone number already exists. Please login instead.' },
          { status: 409 }
        );
      }

      try {
        owner = await prisma.owner.create({
          data: {
            name: pending.name,
            email: pending.email,
            phone: pending.phone,
            passwordHash: pending.passwordHash,
            emailVerified: true,
            // Owner account is active immediately; admin approval applies to arenas (Turf)
            status: 'APPROVED',
          },
          include: {
            turfs: {
              select: {
                id: true,
                name: true,
                slug: true,
                approvalStatus: true,
                isActive: true,
              },
            },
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
      if (!owner) {
        return NextResponse.json({ error: 'Account not found. Please register first.' }, { status: 404 });
      }

      if (!owner.emailVerified) {
        owner = await prisma.owner.update({
          where: { id: owner.id },
          data: { emailVerified: true },
          include: {
            turfs: {
              select: {
                id: true,
                name: true,
                slug: true,
                approvalStatus: true,
                isActive: true,
              },
            },
          },
        });
      }
    }

    // ── Sign JWT ──────────────────────────────────────────────────────────────
    const token = signOwnerToken({
      ownerId: owner.id,
      email: owner.email,
      name: owner.name,
      status: owner.status,
      tokenVersion: owner.tokenVersion,
    });

    const session = {
      id: owner.id,
      name: owner.name,
      phone: owner.phone,
      email: owner.email,
      status: owner.status,
      turfs: owner.turfs,
    };

    const response = NextResponse.json({
      success: true,
      message: purpose === 'register' ? 'Email verified! Account is ready.' : 'Logged in via OTP!',
      owner: session,
      token,
    });

    response.cookies.set('owner_auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60,
      path: '/',
    });

    if (purpose === 'register') {
      response.cookies.set('pending_owner_reg', '', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 0,
        path: '/',
      });
    }

    return response;
  } catch (err) {
    console.error('[POST /api/auth/verify-otp (owner)]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
