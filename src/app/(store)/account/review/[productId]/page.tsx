import { ActionForm } from '@/components/admin/ActionForm';
import { box } from '@/components/admin/Field';
import { reviewSubmitAction } from '@/features/customers/actions';
import { requireUser } from '@/lib/auth/authorize';

export const metadata = { title: 'রিভিউ লিখুন', robots: { index: false } };

export default async function ReviewPage({ params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  await requireUser(`/account/review/${productId}`);
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-bold">রিভিউ লিখুন</h1>
      <ActionForm action={reviewSubmitAction}>
        <input type="hidden" name="id" value={productId} />
        <select name="rating" aria-label="রেটিং" defaultValue="5" className={box}>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)}</option>)}
        </select>
        <input name="title" required aria-label="শিরোনাম" placeholder="শিরোনাম" className={box} />
        <textarea name="text" required rows={5} aria-label="মতামত" placeholder="আপনার মতামত" className={box} />
      </ActionForm>
      <p className="mt-2 text-sm text-muted">অনুমোদনের পর রিভিউটি দেখা যাবে।</p>
    </div>
  );
}
