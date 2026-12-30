'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';
import { runOrderAction } from './run';

const flag = z.literal('on').optional();
const schema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/), kind: z.enum(['status', 'verify', 'reject', 'cod_paid']),
  to: z.string().max(30).optional(), note: z.string().max(200).optional(), amount: z.coerce.number().nonnegative().optional(),
  restock: flag, markCodPaid: flag, restoreCoupon: flag,
});

export async function orderAction(formData: FormData) {
  const { uid, staff } = await requireStaff('orders.read'); // the planner checks the specific permission
  const input = schema.parse(Object.fromEntries(formData));
  const error = await runOrderAction(adminDb(), { uid, role: staff.role, email: staff.email }, input);
  redirect(`/admin/orders/${input.id}?${error ? new URLSearchParams({ error }) : 'done=1'}`);
}
