import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';

// Simple admin auth via env-defined credentials + session cookie
// For a production admin app, replace this with a proper JWT flow

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@turf.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password required' }, { status: 400 });
    }

    // Check against env credentials first
    if (email.toLowerCase() === ADMIN_EMAIL.toLowerCase() && password === ADMIN_PASSWORD) {
      const response = NextResponse.json({ success: true, admin: { email: ADMIN_EMAIL, name: 'Super Admin' } });
      response.cookies.set('admin_session', 'authenticated', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 24 * 60 * 60,
        path: '/',
      });
      return response;
    }

    // Also check if any User with ADMIN role exists
    const adminUser = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (adminUser && adminUser.role === 'ADMIN' && adminUser.passwordHash) {
      const valid = await bcrypt.compare(password, adminUser.passwordHash);
      if (valid) {
        const response = NextResponse.json({ success: true, admin: { email: adminUser.email, name: adminUser.name } });
        response.cookies.set('admin_session', `admin:${adminUser.id}`, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          maxAge: 24 * 60 * 60,
          path: '/',
        });
        return response;
      }
    }

    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  } catch (err) {
    console.error('[POST /api/admin/auth/login]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
