import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyOwnerToken } from '@/lib/jwt';

export async function POST(request: NextRequest) {
  try {
    // Auth: verify token without enforcing APPROVED status
    const cookieToken = request.cookies.get('owner_auth_token')?.value;
    const authHeader = request.headers.get('authorization');
    const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    const token = cookieToken || headerToken;

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized: Owner session token required' }, { status: 401 });
    }

    const payload = verifyOwnerToken(token);
    if (!payload || !payload.ownerId) {
      return NextResponse.json({ error: 'Forbidden: Invalid or expired owner session' }, { status: 403 });
    }

    const ownerId = payload.ownerId;

    const owner = await prisma.owner.findUnique({ where: { id: ownerId } });
    if (!owner) {
      return NextResponse.json({ error: 'Owner not found' }, { status: 404 });
    }

    if (owner.status === 'APPROVED') {
      return NextResponse.json({ error: 'Account is already approved' }, { status: 400 });
    }

    // Keep status as PENDING (ensure it is set)
    await prisma.owner.update({
      where: { id: ownerId },
      data: { status: 'PENDING' },
    });

    return NextResponse.json({
      success: true,
      message: 'Approval request sent to admin. You will be notified once reviewed.',
    });
  } catch (err) {
    console.error('[POST /api/auth/request-approval]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
