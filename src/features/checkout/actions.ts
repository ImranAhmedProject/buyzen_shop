'use server';
import { z } from 'zod';
import { getSession } from '@/lib/auth/session';
import { adminDb } from '@/lib/firebase/admin';
import { rateLimited } from '@/lib/security/rateLimit';
import { placeOrder, type CheckoutResult } from './place';

const id = z.string().min(1).max(128).regex(/^[^/]+$/);
const schema = z.object({
  items: z.array(z.object({ p: id, v: id.nullable(), q: z.number().int().min(1).max(50) })).min(1).max(60),
  form: z.record(z.string(), z.string().max(400)),
  coupon: z.string().max(40),
  orderNumber: z.string().regex(/^[A-Z0-9]{2,6}-[0-9]{6}-[A-Z0-9]{6}$/),
  expectTotal: z.number().int().nonnegative().nullable(),
});

export async function checkout(raw: unknown): Promise<CheckoutResult> {
  const session = await getSession();
  if (!session) return { ok: false, message: 'আগে লগইন করুন।' };
  if (rateLimited(`checkout:${session.uid}`, 20)) return { ok: false, message: 'অনেকবার চেষ্টা হয়েছে, একটু পরে করুন।' };
  const input = schema.safeParse(raw);
  if (!input.success) return { ok: false, message: 'তথ্য ঠিক নেই।' };
  try {
    return await placeOrder(adminDb(), session.uid, input.data);
  } catch (error) {
    console.error('checkout failed', error);
    return { ok: false, message: 'অর্ডার সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।' };
  }
}
