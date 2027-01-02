import Link from 'next/link';
import { ActionForm } from '@/components/admin/ActionForm';
import { box } from '@/components/admin/Field';
import { getOrders } from '@/features/customers/account';
import { restrictAction } from '@/features/moderation/actions';
import { requireStaff } from '@/lib/auth/authorize';
import { summarize } from '@/lib/db/legacy';
import { adminDb } from '@/lib/firebase/admin';
import { taka } from '@/lib/money';
import { can } from '@/lib/permissions';

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; id?: string }> }) {
  const { staff } = await requireStaff('customers.read');
  const { q = '', id } = await searchParams;
  const term = String(q).toLowerCase();
  const { docs } = await adminDb().collection('users').limit(500).get();
  const selected = docs.find((d) => d.id === id);
  const stats = selected ? (summarize(await getOrders(selected.id)) as { count: number; sales: number }) : null;
  const rows = docs.filter((d) => !term || `${d.get('displayName')} ${d.get('email')} ${d.get('phone')}`.toLowerCase().includes(term));
  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-bold">কাস্টমার</h1>
      {selected && stats && (
        <section className="mt-3 rounded-xl border border-line bg-white p-3">
          <p className="font-bold">{selected.get('displayName') || selected.get('email')}</p>
          <p>{selected.get('email')} · {selected.get('phone')}</p>
          <p>অর্ডার {stats.count.toLocaleString('bn-BD')} · মোট কেনাকাটা {taka(stats.sales)}</p>
          {selected.get('restricted') && <p className="font-bold">অর্ডার করা বন্ধ: {selected.get('restrictedReason')}</p>}
          {can(staff, 'customers.write') && (
            <ActionForm key={selected.id} action={restrictAction}>
              <input type="hidden" name="id" value={selected.id} />
              <input type="hidden" name="restrict" value={selected.get('restricted') ? '0' : '1'} />
              {selected.get('restricted')
                ? <p className="text-sm">সেভ করলে আবার অর্ডার করতে পারবে।</p>
                : <input name="reason" required minLength={3} aria-label="কারণ" placeholder="অর্ডার বন্ধ করার কারণ" className={box} />}
            </ActionForm>
          )}
        </section>
      )}
      <form className="my-3"><input name="q" defaultValue={q} aria-label="খুঁজুন" placeholder="নাম, ইমেইল বা ফোন (এন্টার চাপুন)" className={box} /></form>
      <ul>
        {rows.map((d) => (
          <li key={d.id}><Link href={`?id=${d.id}`} className="block border-b border-line py-3">{d.get('displayName') || '—'} · {d.get('email')}{d.get('restricted') && ' · বন্ধ'}</Link></li>
        ))}
      </ul>
    </div>
  );
}
