import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { signOwnerToken } from '@/lib/jwt';

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();

    if (!email?.trim()) {
      return NextResponse.json({ error: 'Email address is required' }, { status: 400 });
    }
    if (!password) {
      return NextResponse.json({ error: 'Password is required' }, { status: 400 });
    }

    const trimmedEmail = email.trim().toLowerCase();

    const owner = await prisma.owner.findUnique({
      where: { email: trimmedEmail },
      include: { turfs: { select: { id: true, name: true } } },
    });

    // Not found
    if (!owner) {
      return NextResponse.json(
        { error: 'No account found with this email. Please register first.', notFound: true },
        { status: 404 }
      );
    }

    // Account has no password — guide to OTP
    if (!owner.passwordHash) {
      return NextResponse.json(
        { error: 'This account was created before passwords were introduced. Please use OTP login instead.', useOtp: true },
        { status: 400 }
      );
    }

    const isValid = await bcrypt.compare(password, owner.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: 'Incorrect password. Please try again or use OTP login.' },
        { status: 401 }
      );
    }

    if (!owner.emailVerified) {
      return NextResponse.json(
        { error: 'Please verify your email address before logging in.', unverified: true, email: owner.email },
        { status: 403 }
      );
    }

    if (owner.status === 'PENDING') {
      return NextResponse.json(
        { error: 'Your account is pending administrator approval. Access will be unlocked once approved.', pendingApproval: true },
        { status: 403 }
      );
    }

    if (owner.status === 'REJECTED') {
      return NextResponse.json(
        { error: 'Your registration was rejected by the platform administrator.', rejected: true },
        { status: 403 }
      );
    }

    const token = signOwnerToken({
      ownerId: owner.id,
      email: owner.email,
      name: owner.name,
      status: owner.status,
    });

    const session = {
      id: owner.id,
      name: owner.name,
      phone: owner.phone,
      email: owner.email,
      status: owner.status,
      turfs: owner.turfs,
    };

    const response = NextResponse.json({ success: true, owner: session, token });
    response.cookies.set('owner_auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60,
      path: '/',
    });
    return response;
  } catch (err) {
    console.error('[POST /api/auth/login (owner)]', err);
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}
