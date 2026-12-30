'use server';
import { headers } from 'next/headers';
import { z } from 'zod';
import { adminConfigured, adminDb } from '@/lib/firebase/admin';
import { rateLimited } from '@/lib/security/rateLimit';
import { quoteLines, stockKey, type Quote } from './quote';

const id = z.string().min(1).max(128).regex(/^[^/]+$/);
const schema = z.array(z.object({ p: id, v: id.nullable(), q: z.number().int().min(1).max(50) })).max(60);

export async function quoteCart(input: unknown): Promise<Quote> {
  const items = schema.parse(input);
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0] ?? 'local';
  if (rateLimited(`quote:${ip}`, 60)) throw new Error('Too many requests');
  if (!adminConfigured) throw new Error('Store database is not configured');
  if (!items.length) return { lines: [], subtotal: 0 };
  const db = adminDb();
  const load = async (paths: string[]) => new Map((await db.getAll(...paths.map((p) => db.doc(p)))).map((s) => [s.id, s.data()]));
  const [products, stock] = await Promise.all([
    load([...new Set(items.map((i) => `products/${i.p}`))]),
    load([...new Set(items.map((i) => `inventory/${stockKey(i)}`))]),
  ]);
  return quoteLines(items, products, stock);
}
