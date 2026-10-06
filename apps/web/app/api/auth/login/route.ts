import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, phone, email } = body;

    if (!phone?.trim()) {
      return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
    }

    const trimmedPhone = phone.trim();
    const trimmedName = name?.trim() || `User ${trimmedPhone.slice(-4)}`;

    const user = await prisma.user.upsert({
      where: { phone: trimmedPhone },
      update: {
        ...(name?.trim() ? { name: trimmedName } : {}),
        ...(email?.trim() ? { email: email.trim() } : {}),
      },
      create: {
        phone: trimmedPhone,
        name: trimmedName,
        email: email?.trim() || null,
        role: 'USER',
      },
    });

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('[POST /api/auth/login]', err);
    return NextResponse.json({ error: 'Failed to authenticate user' }, { status: 500 });
  }
}
