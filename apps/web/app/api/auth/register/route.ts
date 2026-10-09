import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, phone, email } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: 'Full name is required' }, { status: 400 });
    }

    if (!phone?.trim()) {
      return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
    }

    const trimmedPhone = phone.replace(/\D/g, '');
    if (trimmedPhone.length < 10) {
      return NextResponse.json({ error: 'Please enter a valid 10-digit phone number' }, { status: 400 });
    }

    const trimmedName = name.trim();
    const trimmedEmail = email?.trim() || null;

    // Check if user already exists
    const existing = await prisma.user.findUnique({
      where: { phone: trimmedPhone },
    });

    let user;
    if (existing) {
      // Update existing user profile
      user = await prisma.user.update({
        where: { id: existing.id },
        data: {
          name: trimmedName,
          ...(trimmedEmail ? { email: trimmedEmail } : {}),
        },
      });
    } else {
      // Create new user in MySQL
      user = await prisma.user.create({
        data: {
          phone: trimmedPhone,
          name: trimmedName,
          email: trimmedEmail,
          role: 'USER',
        },
      });
    }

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
    console.error('[POST /api/auth/register]', err);
    return NextResponse.json({ error: 'Failed to register user' }, { status: 500 });
  }
}
