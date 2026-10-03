import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { COOKIE, authConfigured, login } from '@/lib/auth';

// Log in.
export async function POST(req: Request) {
  if (!authConfigured()) {
    return NextResponse.json({ error: 'BARISTA_PASSWORD is not set on the server.' }, { status: 500 });
  }
  const { password } = await req.json().catch(() => ({ password: '' }));
  const token = login(typeof password === 'string' ? password : '');
  if (!token) return NextResponse.json({ error: 'Wrong password.' }, { status: 401 });

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return NextResponse.json({ ok: true });
}

// Log out.
export async function DELETE() {
  (await cookies()).delete(COOKIE);
  return NextResponse.json({ ok: true });
}
