'use client';
import { useState } from 'react';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { clientAuth, clientConfigured } from '@/lib/firebase/client';

const field = 'min-h-11 w-full rounded-lg border border-line px-3';
const messages: Record<number, string> = { 403: 'এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই।', 429: 'অনেকবার চেষ্টা হয়েছে, একটু পরে আবার করুন।', 503: 'সার্ভারে Firebase কনফিগার করা হয়নি।' };
const generic = 'লগইন করা যায়নি। ইমেইল ও পাসওয়ার্ড যাচাই করে আবার চেষ্টা করুন।';

export function LoginForm() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const auth = clientAuth();
    if (!auth) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const { user } = await signInWithEmailAndPassword(auth, String(data.get('email')), String(data.get('password')));
      const idToken = await user.getIdToken();
      await signOut(auth); // the HttpOnly cookie is the only session
      const res = await fetch('/api/auth/session', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken }),
      });
      if (res.ok) return location.assign('/admin');
      setError(messages[res.status] ?? generic);
    } catch {
      setError(generic);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="mt-4 grid gap-3">
      <fieldset disabled={!clientConfigured || busy} className="grid gap-3 disabled:opacity-60">
        <input className={field} name="email" type="email" required autoComplete="username" aria-label="ইমেইল" placeholder="ইমেইল" />
        <input className={field} name="password" type="password" required autoComplete="current-password" aria-label="পাসওয়ার্ড" placeholder="পাসওয়ার্ড" />
        <button className="min-h-11 rounded-lg bg-brand-2 font-bold text-white">{busy ? 'অপেক্ষা করুন…' : 'লগইন'}</button>
      </fieldset>
      <p role="alert" className="text-sm text-muted">{clientConfigured ? error : 'Firebase কনফিগার করা হয়নি।'}</p>
    </form>
  );
}
