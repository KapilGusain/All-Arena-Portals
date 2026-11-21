import { NextResponse } from 'next/server';

export async function POST() {
  const response = NextResponse.json({ success: true, message: 'Logged out successfully' });
  response.cookies.set('owner_auth_token', '', {
    httpOnly: true,
    maxAge: 0,
    path: '/',
  });
  return response;
}
