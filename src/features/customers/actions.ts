'use server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';
import { rateLimited } from '@/lib/security/rateLimit';
import { cancelOrder, saveProfile, saveTicket, submitReview } from './save';

const fields = z.record(z.string(), z.string().max(4000)).refine((v) => /^[A-Za-z0-9_-]{0,128}$/.test(v.id ?? ''));

async function handle(data: FormData, save: typeof cancelOrder, next: (id: string) => string) {
  const { uid } = await requireUser();
  if (rateLimited(`account:${uid}`, 10)) return { error: 'একটু পরে আবার চেষ্টা করুন।' };
  const input = fields.safeParse(Object.fromEntries(data));
  if (!input.success) return { error: 'তথ্য ঠিক নেই।' };
  const error = await save(adminDb(), uid, input.data);
  return error ? { error } : { next: next(input.data.id ?? '') };
}
export async function cancelOrderAction(data: FormData) {
  return handle(data, cancelOrder, (id) => `/account/orders/${id}`);
}
export async function reviewSubmitAction(data: FormData) {
  return handle(data, submitReview, () => '/account?review=sent');
}
export async function ticketAction(data: FormData) {
  return handle(data, saveTicket, (id) => (id ? `/account/support?id=${id}` : '/account/support'));
}
export async function profileAction(data: FormData) {
  return handle(data, saveProfile, () => '/account');
}
