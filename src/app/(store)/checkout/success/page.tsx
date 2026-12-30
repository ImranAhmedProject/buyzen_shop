import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getOrder } from '@/features/customers/account';
import { requireUser } from '@/lib/auth/authorize';
import { taka } from '@/lib/money';

export const metadata = { title: 'অর্ডার সম্পন্ন', robots: { index: false } };

export default async function SuccessPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { uid } = await requireUser('/account');
  const order = await getOrder(uid, String((await searchParams).order ?? ''));
  if (!order) notFound();
  return (
    <section className="py-10 text-center">
      <h1 className="text-2xl font-bold">অর্ডার গৃহীত হয়েছে</h1>
      <p className="mt-3">অর্ডার নম্বর <b>{order.orderNumber}</b></p>
      <p>মোট {taka(order.totals.total)}</p>
      {order.payment?.method !== 'cod' && <p className="mt-2 text-muted">আপনার পেমেন্ট যাচাইয়ের অপেক্ষায় আছে।</p>}
      <Link href={`/account/orders/${order.id}`} className="mt-4 inline-block py-3 text-brand-2 underline">অর্ডার দেখুন</Link>
    </section>
  );
}
