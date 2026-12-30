import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { adminAuth, adminConfigured, adminDb } from '@/lib/firebase/admin';
import { parseStaff } from '@/lib/permissions';

export const COOKIE = '__session';
export const MAX_AGE = 60 * 60 * 24 * 5;

async function activeStaff(uid: string) {
  const staff = parseStaff((await adminDb().doc(`staff/${uid}`).get()).data());
  return staff?.active ? staff : null;
}

/** Only a sign-in from the last 5 minutes by active staff gets a session. */
export async function createSession(idToken: string) {
  const token = await adminAuth().verifyIdToken(idToken, true);
  if (Date.now() / 1000 - token.auth_time > 300 || !(await activeStaff(token.uid))) return null;
  return adminAuth().createSessionCookie(idToken, { expiresIn: MAX_AGE * 1000 });
}

/** Re-checks revocation and the staff document on every request. */
export const getSession = cache(async () => {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value || !adminConfigured) return null;
  try {
    const { uid } = await adminAuth().verifySessionCookie(value, true);
    const staff = await activeStaff(uid);
    return staff ? { uid, staff } : null;
  } catch {
    return null;
  }
});
