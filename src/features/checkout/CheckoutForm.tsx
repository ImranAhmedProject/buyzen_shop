'use client';
import Link from 'next/link';
import { useState } from 'react';
import { clearCart, useCart } from '@/features/cart/store';
import { taka } from '@/lib/money';
import { checkout } from './actions';
import type { Totals } from './place';

type Method = { id: string; number: string; accountType: string; note: string };
const names: Record<string, string> = { cod: 'ক্যাশ অন ডেলিভারি', bkash: 'বিকাশ', nagad: 'নগদ' };
const field = 'min-h-11 w-full rounded-lg border border-line bg-white px-3';

export function CheckoutForm({ methods, districts, orderNumber }: { methods: Method[]; districts: string[]; orderNumber: string }) {
  const items = useCart();
  const [method, setMethod] = useState(methods[0]?.id ?? '');
  const [totals, setTotals] = useState<Totals | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const paying = methods.find((m) => m.id === method);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { coupon = '', ...form } = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setBusy(true);
    setMessage('');
    try {
      const result = await checkout({ items, form, coupon, orderNumber, expectTotal: totals?.total ?? null });
      if (!result.ok) { setMessage(result.message); setTotals(null); }
      else if (!result.placed) setTotals(result.totals);
      else { clearCart(); location.assign(`/checkout/success?order=${result.orderNumber}`); return; }
    } catch {
      setMessage('সংযোগে সমস্যা। আবার চেষ্টা করুন।');
    }
    setBusy(false);
  }

  if (!items.length) return <p className="mt-3 text-muted">কার্ট খালি। <Link href="/shop" className="text-brand-2 underline">পণ্য দেখুন</Link></p>;
  const input = (name: string, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <input name={name} aria-label={label} placeholder={label} className={field} {...extra} />;
  return (
    <form onSubmit={submit} className="mx-auto mt-4 grid max-w-lg gap-3"
      onChange={(e) => { const { name } = e.target as unknown as HTMLInputElement; if (!['method', 'trxId', 'senderNumber'].includes(name)) setTotals(null); }}>
      {input('name', 'পুরো নাম', { required: true, autoComplete: 'name' })}
      {input('phone', 'মোবাইল নম্বর', { required: true, type: 'tel', autoComplete: 'tel' })}
      {input('email', 'ইমেইল (ঐচ্ছিক)', { type: 'email', autoComplete: 'email' })}
      <select name="district" required aria-label="জেলা" defaultValue="" className={field}>
        <option value="" disabled>জেলা বাছুন</option>
        {districts.map((d) => <option key={d}>{d}</option>)}
      </select>
      {input('upazila', 'উপজেলা / থানা')}
      {input('area', 'এলাকা')}
      {input('line1', 'বাসা, রাস্তা, গ্রাম', { required: true, autoComplete: 'street-address' })}
      {input('note', 'ডেলিভারি নির্দেশনা (ঐচ্ছিক)')}
      {input('coupon', 'কুপন কোড (ঐচ্ছিক)')}
      <fieldset className="grid gap-1">
        <legend className="font-bold">পেমেন্ট</legend>
        {methods.map((m) => (
          <label key={m.id} className="flex min-h-11 items-center gap-2">
            <input type="radio" name="method" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} />{names[m.id]}
          </label>
        ))}
      </fieldset>
      {totals && (
        <div className="rounded-xl border border-line bg-white p-3">
          <p>সাবটোটাল {taka(totals.subtotal)} · ছাড় {taka(totals.discount)} · ডেলিভারি {taka(totals.shipping)}</p>
          <p className="text-xl font-bold">মোট {taka(totals.total)}</p>
        </div>
      )}
      {totals && paying && method !== 'cod' && (
        <>
          <p>{names[method]} {paying.accountType} নম্বর <b>{paying.number}</b>-এ {taka(totals.total)} পাঠিয়ে নিচের তথ্য দিন। {paying.note}</p>
          {input('senderNumber', 'যে নম্বর থেকে পাঠিয়েছেন', { required: true, type: 'tel' })}
          {input('trxId', 'ট্রানজ্যাকশন আইডি', { required: true })}
        </>
      )}
      <p role="alert">{message}</p>
      <button disabled={busy} className="min-h-11 rounded-lg bg-brand-2 font-bold text-white disabled:opacity-50">
        {busy ? 'অপেক্ষা করুন…' : totals ? `অর্ডার নিশ্চিত করুন (${taka(totals.total)})` : 'মোট দেখুন'}
      </button>
    </form>
  );
}
