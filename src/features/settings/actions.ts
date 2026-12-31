'use server';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';
import type { Permission } from '@/lib/permissions';
import type { Actor } from '../orders/run';
import { saveCoupon, savePayments, saveZone } from './save';

const fields = z.record(z.string(), z.string().max(500));
type Result = Promise<{ error?: string; next?: string }>;

async function handle(data: FormData, permission: Permission, next: string, save: (actor: Actor, input: Record<string, string>) => Promise<string | null>): Result {
  const { uid, staff } = await requireStaff(permission);
  const input = fields.safeParse(Object.fromEntries(data));
  if (!input.success) return { error: 'তথ্য ঠিক নেই।' };
  const error = await save({ uid, role: staff.role, email: staff.email }, input.data);
  return error ? { error } : { next };
}
export async function saveCouponAction(data: FormData): Result {
  return handle(data, 'coupons.write', '/admin/coupons?done=1', (actor, input) => saveCoupon(adminDb(), actor, input));
}
export async function saveZoneAction(data: FormData): Result {
  return handle(data, 'shipping.write', '/admin/shipping?done=1', (actor, input) => saveZone(adminDb(), actor, input, data.getAll('districts').map(String)));
}
export async function savePaymentsAction(data: FormData): Result {
  return handle(data, 'settings.write', '/admin/payments?done=1', (actor, input) => savePayments(adminDb(), actor, input));
}
