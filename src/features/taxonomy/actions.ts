'use server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth/authorize';
import { planTaxonomySave } from '@/lib/db/legacy';
import { applyOps, type Op } from '@/lib/db/ops';
import { adminDb } from '@/lib/firebase/admin';

const text = z.string().max(2000).default('');
const schema = z.object({
  kind: z.enum(['category', 'brand']), id: z.string().regex(/^[^/]{0,128}$/), name: text, slug: text,
  parentId: text, description: text, image: text, visible: z.literal('on').optional(),
});

export async function saveTermAction(data: FormData): Promise<{ error?: string; next?: string }> {
  const parsed = schema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: 'তথ্য ঠিক নেই।' };
  const { kind, id, visible, ...input } = parsed.data;
  const { uid, staff } = await requireStaff(kind === 'category' ? 'categories.write' : 'brands.write');
  const db = adminDb();
  const rows = async (query: FirebaseFirestore.Query) => (await query.get()).docs.map((d): Record<string, unknown> => ({ ...d.data(), id: d.id }));
  const items = await rows(db.collection(kind === 'category' ? 'categories' : 'brands'));
  const products = id ? await rows(db.collection('products').where(`${kind}Id`, '==', id)) : [];
  const current = items.find((i) => i.id === id);
  const [imageKey, pathKey] = kind === 'category' ? ['image', 'imagePath'] : ['logo', 'logoPath'];
  // keep the stored file path only while the image link is unchanged
  const imagePath = current && current[imageKey!] === input.image ? String(current[pathKey!] ?? '') : '';
  const plan = planTaxonomySave({
    kind, creating: !id, id: id || null, form: { ...input, imagePath, visible: visible === 'on' }, items, products,
    actor: { uid, role: staff.role, email: staff.email }, nowMs: Date.now(),
  } as unknown as Parameters<typeof planTaxonomySave>[0]) as { ok: boolean; error?: string; errors?: Record<string, string>; ops?: Op[]; followUp?: Op[] };
  if (!plan.ok) return { error: `সেভ হয়নি: ${Object.entries(plan.errors ?? {}).map(([k, v]) => `${k} (${v})`).join(', ') || plan.error}` };
  const ops = [...plan.ops!, ...(plan.followUp ?? [])];
  for (let i = 0; i < ops.length; i += 400) {
    const batch = db.batch();
    applyOps(db, batch, ops.slice(i, i + 400));
    await batch.commit();
  }
  revalidateTag('catalog', { expire: 0 });
  return { next: `/admin/catalog?kind=${kind}&done=1` };
}
