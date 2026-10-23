import { NextRequest, NextResponse } from 'next/server';
import { verifyOwnerToken, getOwnerJwtSecret } from '@/lib/jwt';
import jwt from 'jsonwebtoken';
import prisma from '@/lib/prisma';

// GET /api/auth/socket-token — issues an ephemeral, narrowly scoped socket ticket
// Token expires in 2 minutes and is strictly scoped to socket room access.
export async function GET(request: NextRequest) {
  try {
    const cookieToken = request.cookies.get('owner_auth_token')?.value;
    if (!cookieToken) {
      return NextResponse.json({ error: 'Unauthorized: Session cookie missing' }, { status: 401 });
    }

    const payload = verifyOwnerToken(cookieToken);
    if (!payload || !payload.ownerId) {
      return NextResponse.json({ error: 'Unauthorized: Invalid session' }, { status: 401 });
    }

    // Verify owner exists and is approved
    const owner = await prisma.owner.findUnique({
      where: { id: payload.ownerId },
      select: { id: true, status: true, emailVerified: true },
    });

    if (!owner || owner.status !== 'APPROVED' || !owner.emailVerified) {
      return NextResponse.json({ error: 'Forbidden: Owner account is not active' }, { status: 403 });
    }

    // Sign a short-lived, ephemeral ticket (2 minutes validity)
    const secret = getOwnerJwtSecret();
    const socketToken = jwt.sign(
      {
        ownerId: owner.id,
        scope: 'socket_access',
      },
      secret,
      { expiresIn: '2m' }
    );

    return NextResponse.json({ socketToken });
  } catch (err) {
    console.error('[GET /api/auth/socket-token]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
