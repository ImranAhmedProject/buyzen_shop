import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { FieldValue } from 'firebase-admin/firestore';
import { adminAuth, adminConfigured, adminDb } from '@/lib/firebase/admin';
import { parseStaff } from '@/lib/permissions';

export const COOKIE = '__session';
export const MAX_AGE = 60 * 60 * 24 * 5;

async function activeStaff(uid: string) {
  const staff = parseStaff((await adminDb().doc(`staff/${uid}`).get()).data());
  return staff?.active ? staff : null;
}

/** Same fields the old app writes on first sign-in, so both apps share one profile. */
async function ensureProfile(token: DecodedIdToken, name?: string) {
  const ref = adminDb().doc(`users/${token.uid}`);
  const now = FieldValue.serverTimestamp();
  if ((await ref.get()).exists) return ref.update({ lastLoginAt: now });
  const clip = (value: unknown, max: number) => String(value ?? '').slice(0, max);
  return ref.create({
    displayName: clip(name || token.name, 80), email: clip(token.email, 120), phone: clip(token.phone_number, 20),
    photoURL: clip(token.picture, 600), notifyPrefs: { email: true }, createdAt: now, lastLoginAt: now,
  });
}

/** Needs a sign-in from the last 5 minutes; the admin area also needs active staff. */
export async function createSession(idToken: string, { admin, name }: { admin: boolean; name?: string }) {
  const token = await adminAuth().verifyIdToken(idToken, true);
  if (Date.now() / 1000 - token.auth_time > 300) return null;
  if (admin && !(await activeStaff(token.uid))) return null;
  await ensureProfile(token, name);
  return adminAuth().createSessionCookie(idToken, { expiresIn: MAX_AGE * 1000 });
}

/** Any signed-in user; `staff` is null for customers. Revocation and staff status are re-checked each request. */
export const getSession = cache(async () => {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value || !adminConfigured) return null;
  try {
    const { uid } = await adminAuth().verifySessionCookie(value, true);
    return { uid, staff: await activeStaff(uid) };
  } catch {
    return null;
  }
});
