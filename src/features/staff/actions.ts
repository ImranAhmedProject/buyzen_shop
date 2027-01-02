'use server';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth/authorize';
import { adminAuth, adminDb } from '@/lib/firebase/admin';
import { saveStaff } from './save';

const schema = z.record(z.string(), z.string().max(200)).refine((v) => /^[^/]{1,128}$/.test(v.uid ?? ''));

export async function saveStaffAction(data: FormData): Promise<{ error?: string; next?: string }> {
  const { uid, staff } = await requireStaff('staff.manage');
  const input = schema.safeParse(Object.fromEntries(data));
  if (!input.success) return { error: 'তথ্য ঠিক নেই।' };
  if (input.data.creating === '1') {
    // By UID, not e-mail look-up: anyone can register an account under someone else's unverified address.
    const account = await adminAuth().getUser(input.data.uid!).catch(() => null);
    if (!account) return { error: 'এই UID-এর কোনো অ্যাকাউন্ট নেই।' };
    if (account.email && account.email.toLowerCase() !== input.data.email?.trim().toLowerCase()) return { error: 'UID আর ইমেইল মিলছে না।' };
  }
  const error = await saveStaff(adminDb(), { uid, role: staff.role, email: staff.email }, input.data);
  return error ? { error } : { next: '/admin/staff?done=1' };
}
