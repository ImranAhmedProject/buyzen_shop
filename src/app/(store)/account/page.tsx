import Link from 'next/link';
import { ActionForm } from '@/components/admin/ActionForm';
import { box } from '@/components/admin/Field';
import { profileAction } from '@/features/customers/actions';
import { LogoutButton } from '@/features/auth/LogoutButton';
import { dateLabel, getOrders, getProfile, statusLabel } from '@/features/customers/account';
import { requireUser } from '@/lib/auth/authorize';
import { taka } from '@/lib/money';

export const metadata = { title: 'আমার অ্যাকাউন্ট', robots: { index: false } };

export default async function AccountPage() {
  const { uid } = await requireUser('/account');
  const [profile, orders] = await Promise.all([getProfile(uid), getOrders(uid)]);
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">আমার অ্যাকাউন্ট</h1>
        <LogoutButton to="/" />
      </div>
      <p className="mt-2 text-muted">{[profile?.displayName, profile?.email, profile?.phone].filter(Boolean).join(' · ')}</p>
      <Link href="/account/support" className="inline-block py-3 text-brand-2 underline">সাপোর্ট টিকেট</Link>
      <details>
        <summary className="min-h-11 cursor-pointer py-3">প্রোফাইল সম্পাদনা</summary>
        <ActionForm action={profileAction}>
          <input name="displayName" defaultValue={profile?.displayName} aria-label="নাম" className={box} />
          <input name="phone" defaultValue={profile?.phone} aria-label="মোবাইল" placeholder="মোবাইল" className={box} />
        </ActionForm>
      </details>
      <h2 className="mt-6 text-xl font-bold">আমার অর্ডার</h2>
      {orders.length === 0 && <p className="mt-2 text-muted">এখনো কোনো অর্ডার নেই।</p>}
      <ul className="mt-3 grid gap-3">
        {orders.map((o) => (
          <li key={o.id}>
            <Link href={`/account/orders/${o.id}`} className="flex flex-wrap justify-between gap-2 rounded-xl border border-line bg-white p-3">
              <span className="font-bold">{o.orderNumber}</span>
              <span>{statusLabel(o.status)}</span>
              <span className="text-muted">{dateLabel(o.createdAtMs)}</span>
              <span className="font-bold">{taka(o.totals.total)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
