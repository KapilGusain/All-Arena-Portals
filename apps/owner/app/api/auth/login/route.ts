import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { phone, email } = body;

    if (!phone?.trim() && !email?.trim()) {
      return NextResponse.json({ error: 'Phone or email is required' }, { status: 400 });
    }

    // Find existing owner only
    const owner = await prisma.owner.findFirst({
      where: {
        OR: [
          ...(phone?.trim() ? [{ phone: phone.trim() }] : []),
          ...(email?.trim() ? [{ email: email.trim().toLowerCase() }] : []),
        ],
      },
      include: { turfs: { select: { id: true, name: true } } },
    });

    if (!owner) {
      return NextResponse.json(
        { error: 'No account found. Please register first.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      owner: {
        id: owner.id,
        name: owner.name,
        phone: owner.phone,
        email: owner.email,
        status: owner.status,
        turfs: owner.turfs,
      },
    });
  } catch (err) {
    console.error('[POST /api/auth/login (owner)]', err);
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}
