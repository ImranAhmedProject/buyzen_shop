import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { COOKIE, MAX_AGE, createSession, getSession } from '@/lib/auth/session';
import { adminAuth, adminConfigured } from '@/lib/firebase/admin';
import { rateLimited } from '@/lib/security/rateLimit';

const body = z.object({
  idToken: z.string().min(20).max(8192), area: z.enum(['admin', 'account']), name: z.string().max(80).optional(),
});
const fail = (status: number) => NextResponse.json({ ok: false }, { status });
function sameOrigin(req: NextRequest) {
  const origin = req.headers.get('origin');
  return !!origin && URL.canParse(origin) && new URL(origin).host === req.headers.get('host');
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403);
  if (rateLimited(req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local')) return fail(429);
  if (!adminConfigured) return fail(503);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400);
  const cookie = await createSession(parsed.data.idToken, { admin: parsed.data.area === 'admin', name: parsed.data.name }).catch((error) => {
    console.error('session failed', error.code ?? error.message);
    return null;
  });
  if (!cookie) return fail(403);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, cookie, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: MAX_AGE,
  });
  return res;
}

export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403);
  const session = await getSession();
  if (session) await adminAuth().revokeRefreshTokens(session.uid);
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE);
  return res;
}
