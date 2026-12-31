'use server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';
import { saveSimpleProduct } from './save';

const ref = z.string().max(60).regex(/^[^/]*$/);
const schema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/), mode: z.enum(['create', 'update']), categoryId: ref, brandId: ref,
}).catchall(z.string().max(20000));

export async function saveProductAction(data: FormData): Promise<{ error?: string; next?: string }> {
  const { uid, staff } = await requireStaff('products.write');
  const parsed = schema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: 'তথ্য ঠিক নেই।' };
  const { id, mode, ...input } = parsed.data;
  const error = await saveSimpleProduct(adminDb(), { uid, role: staff.role, email: staff.email }, id, mode, input as Record<string, string>);
  if (error) return { error };
  revalidateTag('catalog', { expire: 0 });
  return { next: `/admin/products/${id}?done=1` };
}
