import type { Firestore } from 'firebase-admin/firestore';
import { planPageSave } from '../../lib/db/legacy';
import { applyOps, type Op } from '../../lib/db/ops';
import type { Actor } from '../orders/run';

export function savePage(db: Firestore, actor: Actor, input: Record<string, string>) {
  return db.runTransaction(async (tx): Promise<string | null> => {
    const slug = input.slug ?? '';
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 60) return 'Slug শুধু ছোট হাতের ইংরেজি, সংখ্যা ও - দিয়ে লিখুন।';
    const existing = (await tx.get(db.doc(`pages/${slug}`))).data();
    const plan = planPageSave({
      isNew: input.isNew === '1', actor, existing: existing ? { ...existing, slug } : null,
      page: { slug, title: input.title, body: input.body, visible: input.visible === 'on', footer: input.footer === 'on', sort: Number(input.sort) || 0, seoTitle: input.seoTitle, seoDescription: input.seoDescription },
    } as unknown as Parameters<typeof planPageSave>[0]) as { ok: boolean; error?: string; ops?: Op[] };
    if (!plan.ok) return `সেভ হয়নি (${plan.error})`;
    applyOps(db, tx, plan.ops!);
    return null;
  });
}
