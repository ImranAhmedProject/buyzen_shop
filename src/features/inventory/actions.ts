'use server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';
import { changeStock } from './run';

const schema = z.object({ key: z.string().regex(/^[^/]{1,128}$/), action: z.string().regex(/^[a-z]+:[a-z]+$/), qty: z.string().max(7), note: z.string().max(300) });

export async function adjustStockAction(data: FormData): Promise<{ error?: string; next?: string }> {
  const { uid, staff } = await requireStaff('inventory.adjust');
  const input = schema.safeParse(Object.fromEntries(data));
  if (!input.success) return { error: 'তথ্য ঠিক নেই।' };
  const error = await changeStock(adminDb(), { uid, role: staff.role, email: staff.email }, input.data);
  if (error) return { error };
  revalidateTag('catalog', { expire: 0 });
  return { next: '/admin/inventory?done=1' };
}
