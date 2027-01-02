'use server';
import { FieldValue } from 'firebase-admin/firestore';
import { revalidateTag } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth/authorize';
import { adminConfigured, adminDb } from '@/lib/firebase/admin';
import { rateLimited } from '@/lib/security/rateLimit';
import { savePage } from './save';

export async function subscribeAction(data: FormData): Promise<{ error?: string; ok?: string }> {
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0] ?? 'local';
  if (rateLimited(`news:${ip}`, 5)) return { error: 'একটু পরে চেষ্টা করুন।' };
  const email = z.string().trim().toLowerCase().max(120).pipe(z.email()).safeParse(data.get('email'));
  if (!email.success) return { error: 'সঠিক ইমেইল দিন।' };
  if (!adminConfigured) return { error: 'এখন সাবস্ক্রাইব করা যাচ্ছে না।' };
  await adminDb().doc(`newsletter/${email.data}`).set({ email: email.data, source: 'footer', createdAt: FieldValue.serverTimestamp() });
  return { ok: 'সাবস্ক্রাইব হয়েছে। ধন্যবাদ।' };
}

export async function savePageAction(data: FormData): Promise<{ error?: string; next?: string }> {
  const { uid, staff } = await requireStaff('content.write');
  const input = z.record(z.string(), z.string().max(30000)).safeParse(Object.fromEntries(data));
  if (!input.success) return { error: 'লেখা অনেক বড়।' };
  const error = await savePage(adminDb(), { uid, role: staff.role, email: staff.email }, input.data);
  if (error) return { error };
  revalidateTag('catalog', { expire: 0 });
  return { next: `/admin/pages?slug=${input.data.slug}` };
}
