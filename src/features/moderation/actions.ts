'use server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';
import type { Permission } from '@/lib/permissions';
import { moderateReview, replyTicket, setRestriction } from './save';

const fields = z.record(z.string(), z.string().max(4000)).refine((v) => /^[^/]{1,300}$/.test(v.id ?? ''));

async function handle(data: FormData, permission: Permission, next: string, save: typeof setRestriction) {
  const { uid, staff } = await requireStaff(permission);
  const input = fields.safeParse(Object.fromEntries(data));
  if (!input.success) return { error: 'তথ্য ঠিক নেই।' };
  const error = await save(adminDb(), { uid, role: staff.role, email: staff.email }, input.data);
  if (error) return { error };
  revalidateTag('catalog', { expire: 0 });
  return { next };
}
export async function restrictAction(data: FormData) {
  return handle(data, 'customers.write', `/admin/customers?id=${encodeURIComponent(String(data.get('id')))}`, setRestriction);
}
export async function reviewAction(data: FormData) {
  return handle(data, 'reviews.moderate', '/admin/reviews', moderateReview);
}
export async function replyAction(data: FormData) {
  return handle(data, 'support.reply', `/admin/support?id=${encodeURIComponent(String(data.get('id')))}`, replyTicket);
}
