'use client';
import Link from 'next/link';
import { useCart } from './store';

export function CartLink() {
  const count = useCart().reduce((sum, i) => sum + i.q, 0);
  return (
    <Link href="/cart" className="py-3 font-bold">
      কার্ট{count > 0 && <span className="ml-1 rounded-full bg-brand-2 px-2 text-sm text-white">{count.toLocaleString('bn-BD')}</span>}
    </Link>
  );
}
