import Link from 'next/link';
import { ActionForm } from '@/components/admin/ActionForm';
import { box } from '@/components/admin/Field';
import { reviewAction } from '@/features/moderation/actions';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';

const states = [['pending', 'অপেক্ষমাণ'], ['approved', 'অনুমোদিত'], ['rejected', 'প্রত্যাখ্যাত']] as const;

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff('reviews.moderate');
  const { status = 'pending' } = await searchParams;
  const { docs } = await adminDb().collection('reviews').where('status', '==', String(status)).limit(100).get();
  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-bold">রিভিউ</h1>
      <nav className="flex gap-4">{states.map(([s, label]) => <Link key={s} href={`?status=${s}`} className="py-3">{label}</Link>)}</nav>
      {docs.length === 0 && <p className="text-muted">কোনো রিভিউ নেই।</p>}
      {docs.map((d) => (
        <article key={d.id} className="mb-3 rounded-xl border border-line bg-white p-3">
          <p className="font-bold">{d.get('userName')} · {d.get('rating')}★ · {d.get('title')}</p>
          <p>{d.get('text')}</p>
          <ActionForm action={reviewAction}>
            <input type="hidden" name="id" value={d.id} />
            <select name="to" aria-label="সিদ্ধান্ত" defaultValue={status === 'approved' ? 'rejected' : 'approved'} className={box}>
              <option value="approved">অনুমোদন</option><option value="rejected">প্রত্যাখ্যান</option>
            </select>
            <input name="note" aria-label="কারণ" placeholder="প্রত্যাখ্যানের কারণ (ঐচ্ছিক)" className={box} />
          </ActionForm>
        </article>
      ))}
    </div>
  );
}
