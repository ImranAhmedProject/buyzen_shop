/* eslint-disable @next/next/no-img-element -- product images come from any host */
'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { taka } from '@/lib/money';
import { quoteCart } from './actions';
import type { Quote } from './quote';
import { setQty, useCart } from './store';

const notes = { ok: '', reduced: 'স্টক অনুযায়ী পরিমাণ কমানো হয়েছে।', unavailable: 'এখন কেনা যাচ্ছে না।' };
const button = 'min-h-11 min-w-11 rounded-lg border border-line bg-white px-3';

export function CartView() {
  const items = useCart();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!items.length) return;
    let live = true;
    quoteCart(items).then(
      (q) => { if (live) { setQuote(q); setFailed(false); } },
      () => { if (live) setFailed(true); },
    );
    return () => { live = false; };
  }, [items]);

  if (!items.length) return <p className="text-muted">কার্ট খালি। <Link href="/shop" className="text-brand-2 underline">পণ্য দেখুন</Link></p>;
  if (failed) return <p role="alert">কার্টের দাম আনা যায়নি। পেজটি রিলোড করুন।</p>;
  if (!quote) return <p className="text-muted">দাম ও স্টক যাচাই হচ্ছে…</p>;
  return (
    <>
      <h1 className="text-2xl font-bold">কার্ট</h1>
      <ul className="mt-4 grid gap-3">
        {quote.lines.map((line) => (
          <li key={`${line.p}-${line.v}`} className="flex gap-3 rounded-xl border border-line bg-white p-3">
            {line.image && <img src={line.image} alt="" className="size-20 rounded-lg object-cover" />}
            <div className="min-w-0 flex-1">
              <Link href={`/product/${line.slug}`} className="font-bold">{line.name}</Link>
              <p className="text-sm text-muted">{line.variant} {line.unit > 0 && taka(line.unit)}</p>
              <p className="text-sm text-muted">{notes[line.status]}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button type="button" className={button} aria-label="কমান" disabled={line.q < 2} onClick={() => setQty(line.p, line.v, line.q - 1)}>−</button>
                <span>{line.q.toLocaleString('bn-BD')}</span>
                <button type="button" className={button} aria-label="বাড়ান" disabled={line.status !== 'ok'} onClick={() => setQty(line.p, line.v, line.q + 1)}>+</button>
                <button type="button" className={button} onClick={() => setQty(line.p, line.v, 0)}>সরান</button>
                <span className="ml-auto font-bold">{taka(line.total)}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-right text-xl font-bold">সাবটোটাল: {taka(quote.subtotal)}</p>
      <p className="mt-1 text-right text-sm text-muted">ডেলিভারি চার্জ ও কুপন চেকআউটে যোগ হবে।</p>
      <Link href="/checkout" className="mt-3 block rounded-lg bg-brand-2 py-3 text-center font-bold text-white">চেকআউট করুন</Link>
    </>
  );
}
