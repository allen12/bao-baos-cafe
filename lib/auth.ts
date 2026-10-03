import { createHash, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';

export const COOKIE = 'barista';

function password(): string | null {
  return process.env.BARISTA_PASSWORD || (process.env.NODE_ENV === 'production' ? null : 'baobao');
}

function tokenFor(pw: string) {
  return createHash('sha256').update(`baobao:${pw}`).digest('hex');
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Returns the session token if the password is right, otherwise null. */
export function login(input: string): string | null {
  const pw = password();
  if (!pw || !safeEqual(tokenFor(input), tokenFor(pw))) return null;
  return tokenFor(pw);
}

export function authConfigured() {
  return password() !== null;
}

export async function isBarista(): Promise<boolean> {
  const pw = password();
  if (!pw) return false;
  const c = (await cookies()).get(COOKIE)?.value;
  return !!c && safeEqual(c, tokenFor(pw));
}
