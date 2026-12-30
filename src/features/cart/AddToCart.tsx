'use client';
import Link from 'next/link';
import { useState } from 'react';
import { taka } from '@/lib/money';
import { addItem } from './store';

type Variant = { id: string; label: string; price: number; available: boolean };

export function AddToCart({ productId, variants, buyable }: { productId: string; variants: Variant[]; buyable: boolean }) {
  const [chosen, setChosen] = useState(variants.find((v) => v.available)?.id ?? '');
  const [added, setAdded] = useState(false);
  const allowed = variants.length ? variants.some((v) => v.id === chosen && v.available) : buyable;
  return (
    <div className="mt-4 grid gap-2">
      {variants.length > 0 && (
        <select aria-label="ভ্যারিয়েন্ট" value={chosen} onChange={(e) => { setChosen(e.target.value); setAdded(false); }} className="min-h-11 rounded-lg border border-line bg-white px-3">
          {variants.map((v) => <option key={v.id} value={v.id} disabled={!v.available}>{v.label} · {taka(v.price)}{v.available ? '' : ' (স্টক শেষ)'}</option>)}
        </select>
      )}
      <button type="button" disabled={!allowed} onClick={() => { addItem(productId, variants.length ? chosen : null); setAdded(true); }} className="min-h-11 rounded-lg bg-brand-2 font-bold text-white disabled:opacity-50">
        কার্টে যোগ করুন
      </button>
      <p role="status">{added && <Link href="/cart" className="text-brand-2 underline">যোগ হয়েছে। কার্ট দেখুন</Link>}</p>
    </div>
  );
}
