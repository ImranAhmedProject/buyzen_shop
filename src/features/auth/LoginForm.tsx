'use client';
import { useState } from 'react';
import {
  GoogleAuthProvider, createUserWithEmailAndPassword, sendPasswordResetEmail,
  signInWithEmailAndPassword, signInWithPopup, signOut, type User,
} from 'firebase/auth';
import { clientAuth, clientConfigured } from '@/lib/firebase/client';

const field = 'min-h-11 w-full rounded-lg border border-line px-3';
const link = 'min-h-11 text-sm text-brand-2 underline';
const messages: Record<number, string> = { 403: 'এই অ্যাকাউন্টের অনুমতি নেই।', 429: 'অনেকবার চেষ্টা হয়েছে, একটু পরে আবার করুন।', 503: 'সার্ভারে Firebase কনফিগার করা হয়নি।' };
const generic = 'কাজটি করা যায়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।';

export function LoginForm({ admin = false, next = '/account' }: { admin?: boolean; next?: string }) {
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage('');
    try { await action(); } catch { setMessage(generic); }
    setBusy(false);
  }
  async function finish(user: User, name?: string) {
    const idToken = await user.getIdToken();
    await signOut(clientAuth()!); // the HttpOnly cookie is the only session
    const res = await fetch('/api/auth/session', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idToken, area: admin ? 'admin' : 'account', name }),
    });
    if (res.ok) location.assign(admin ? '/admin' : next);
    else setMessage(messages[res.status] ?? generic);
  }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const auth = clientAuth();
    if (!auth) return;
    const data = new FormData(event.currentTarget);
    const sign = register ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
    void run(async () => {
      const { user } = await sign(auth, email.trim(), String(data.get('password')));
      await finish(user, register ? String(data.get('name')).trim() : undefined);
    });
  }
  function google() {
    const auth = clientAuth();
    if (auth) void run(async () => finish((await signInWithPopup(auth, new GoogleAuthProvider())).user));
  }
  function reset() {
    const auth = clientAuth();
    if (!auth || !email) return setMessage('আগে ইমেইল লিখুন।');
    void run(async () => {
      await sendPasswordResetEmail(auth, email.trim());
      setMessage('অ্যাকাউন্ট থাকলে রিসেট লিংক ইমেইলে যাবে।');
    });
  }

  return (
    <form onSubmit={submit} className="mt-4 grid gap-3">
      <fieldset disabled={!clientConfigured || busy} className="grid gap-3 disabled:opacity-60">
        {register && <input className={field} name="name" required maxLength={80} autoComplete="name" aria-label="নাম" placeholder="নাম" />}
        <input className={field} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" aria-label="ইমেইল" placeholder="ইমেইল" />
        <input className={field} name="password" type="password" required minLength={register ? 6 : undefined} autoComplete={register ? 'new-password' : 'current-password'} aria-label="পাসওয়ার্ড" placeholder="পাসওয়ার্ড" />
        <button className="min-h-11 rounded-lg bg-brand-2 font-bold text-white">{busy ? 'অপেক্ষা করুন…' : register ? 'অ্যাকাউন্ট খুলুন' : 'লগইন'}</button>
        <button type="button" onClick={google} className="min-h-11 rounded-lg border border-line">Google দিয়ে লগইন</button>
        <button type="button" onClick={reset} className={link}>পাসওয়ার্ড ভুলে গেছেন?</button>
        {!admin && <button type="button" onClick={() => setRegister(!register)} className={link}>{register ? 'আগের অ্যাকাউন্টে লগইন করুন' : 'নতুন অ্যাকাউন্ট খুলুন'}</button>}
      </fieldset>
      <p role="alert" className="text-sm text-muted">{clientConfigured ? message : 'Firebase কনফিগার করা হয়নি।'}</p>
    </form>
  );
}
