import { NextRequest, NextResponse } from 'next/server';

const PROTECTED_PATHS = ['/dashboard', '/bookings', '/slots', '/my-turf', '/earnings', '/settings', '/setup-turf'];
const AUTH_ONLY_PATHS = ['/login', '/register'];

function base64UrlDecode(str: string): string {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return atob(base64);
}

function base64UrlToUint8Array(str: string): Uint8Array {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function verifyJwtEdge(
  token: string,
  secret: string,
  expectedIssuer = 'turf-owner'
): Promise<boolean> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;

    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(base64UrlDecode(headerB64));
    if (header.alg !== 'HS256') return false;

    const payload = JSON.parse(base64UrlDecode(payloadB64));
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && payload.exp < now) return false;
    if (payload.iss && payload.iss !== expectedIssuer) return false;

    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      enc.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const dataToVerify = enc.encode(`${headerB64}.${payloadB64}`);
    const signature = base64UrlToUint8Array(sigB64);
    return await crypto.subtle.verify('HMAC', key, signature as unknown as BufferSource, dataToVerify);
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const response = NextResponse.next();
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  const secret = process.env.OWNER_JWT_SECRET || 'turf_owner_secret_jwt_key_2026_dev_only';
  const token = request.cookies.get('owner_auth_token')?.value;

  const isProtectedPath = PROTECTED_PATHS.some((p) => pathname.startsWith(p));
  const isAuthOnlyPath = AUTH_ONLY_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  let isValid = false;
  if (token) {
    isValid = await verifyJwtEdge(token, secret, 'turf-owner');
  }

  // 1. Guard protected paths: require cryptographically valid owner token
  if (isProtectedPath) {
    if (!isValid) {
      const redirectRes = NextResponse.redirect(new URL('/login', request.url));
      // Clear invalid/expired cookie
      if (token) {
        redirectRes.cookies.set('owner_auth_token', '', { httpOnly: true, maxAge: 0, path: '/' });
      }
      return redirectRes;
    }
  }

  // 2. Redirect authenticated owners away from /login and /register
  if (isAuthOnlyPath && isValid) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api).*)'],
};
