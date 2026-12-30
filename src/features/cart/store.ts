'use client';
import { useSyncExternalStore } from 'react';
import type { CartItem } from './quote';

const KEY = 'buyzen_cart';
const EMPTY: CartItem[] = [];
let cache = { raw: '[]', items: EMPTY };

function read() {
  try {
    const raw = localStorage.getItem(KEY) ?? '[]';
    if (raw !== cache.raw) {
      const parsed: CartItem[] = JSON.parse(raw);
      cache = { raw, items: parsed.filter((i) => typeof i?.p === 'string' && Number.isInteger(i.q) && i.q > 0).slice(0, 60) };
    }
  } catch {
    return EMPTY;
  }
  return cache.items;
}
function write(items: CartItem[]) {
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event('cart'));
}
function subscribe(listener: () => void) {
  window.addEventListener('cart', listener);
  window.addEventListener('storage', listener);
  return () => { window.removeEventListener('cart', listener); window.removeEventListener('storage', listener); };
}
export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY);

const same = (a: CartItem, p: string, v: string | null) => a.p === p && a.v === v;
export function setQty(p: string, v: string | null, q: number) {
  const items = read();
  if (q < 1) return write(items.filter((i) => !same(i, p, v)));
  const next = { p, v, q: Math.min(q, 50) };
  write(items.some((i) => same(i, p, v)) ? items.map((i) => (same(i, p, v) ? next : i)) : [...items, next]);
}
export const clearCart = () => write([]);
export const addItem = (p: string, v: string | null) => setQty(p, v, (read().find((i) => same(i, p, v))?.q ?? 0) + 1);
