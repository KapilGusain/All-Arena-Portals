import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// POST /api/auth/register — create a brand-new owner account
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, phone, email, password } = body;

    if (!name?.trim()) return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    if (!phone?.trim()) return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
    if (!email?.trim()) return NextResponse.json({ error: 'Email is required' }, { status: 400 });

    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();

    // Validate phone
    if (!/^\d{10}$/.test(trimmedPhone)) {
      return NextResponse.json({ error: 'Phone number must be exactly 10 digits' }, { status: 400 });
    }

    // Validate email
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
    }

    // Check if already registered
    const existing = await prisma.owner.findFirst({
      where: {
        OR: [{ phone: trimmedPhone }, { email: trimmedEmail }],
      },
    });

    if (existing) {
      if (existing.phone === trimmedPhone) {
        return NextResponse.json({ error: 'This phone number is already registered. Please login instead.' }, { status: 409 });
      }
      return NextResponse.json({ error: 'This email is already registered. Please login instead.' }, { status: 409 });
    }

    // Create owner (APPROVED for now — admin can change later)
    const owner = await prisma.owner.create({
      data: {
        name: trimmedName,
        phone: trimmedPhone,
        email: trimmedEmail,
        status: 'APPROVED',
      },
      include: { turfs: true },
    });

    return NextResponse.json({
      success: true,
      owner: {
        id: owner.id,
        name: owner.name,
        phone: owner.phone,
        email: owner.email,
        status: owner.status,
        turfs: [],
      },
    });
  } catch (err) {
    console.error('[POST /api/auth/register]', err);
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}
