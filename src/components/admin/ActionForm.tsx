'use client';
import { useState } from 'react';

type Props = { action: (data: FormData) => Promise<{ error?: string; next?: string; ok?: string }>; children: React.ReactNode; label?: string };

/** Submits without React's automatic form reset, so typed values survive a validation error. */
export function ActionForm({ action, children, label = 'সেভ করুন' }: Props) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await action(new FormData(event.currentTarget));
      if (result.next) { location.assign(result.next); return; }
      setError(result.error ?? result.ok ?? '');
    } catch {
      setError('সেভ করা যায়নি।');
    }
    setBusy(false);
  }
  return (
    <form onSubmit={submit} className="mt-3 grid gap-3">
      {children}
      <p role="alert" className="font-bold">{error}</p>
      <button disabled={busy} className="min-h-11 rounded-lg bg-brand-2 font-bold text-white disabled:opacity-50">{busy ? 'অপেক্ষা করুন…' : label}</button>
    </form>
  );
}
