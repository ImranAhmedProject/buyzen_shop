import Link from 'next/link';
import { ActionForm } from '@/components/admin/ActionForm';
import { Check, Field, box } from '@/components/admin/Field';
import { saveStaffAction } from '@/features/staff/actions';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';
import { ROLES } from '@/lib/permissions';
import { ROLE_IDS, type Role } from '@/lib/permissions/roles';

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ uid?: string; done?: string }> }) {
  await requireStaff('staff.manage');
  const { uid, done } = await searchParams;
  const { docs } = await adminDb().collection('staff').get();
  const s = docs.find((d) => d.id === uid)?.data();
  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-bold">{s ? s.name || s.email || uid : 'নতুন স্টাফ'}</h1>
      {done && <p role="status" className="text-brand-2">সেভ হয়েছে।</p>}
      <ActionForm key={uid ?? 'new'} action={saveStaffAction}>
        <input type="hidden" name="creating" value={s ? '0' : '1'} />
        <Field label="UID (Firebase console → Authentication)" name="uid" required readOnly={!!s} defaultValue={s ? uid : ''} />
        <Field label="ইমেইল" name="email" type="email" required={!s} defaultValue={s?.email ?? ''} />
        <Field label="নাম" name="name" defaultValue={s?.name ?? ''} />
        <label className="grid gap-1 text-sm">রোল
          <select name="role" defaultValue={s?.role ?? 'customer_support'} className={box}>
            {ROLE_IDS.map((r) => <option key={r} value={r}>{ROLES[r].bn}</option>)}
          </select>
        </label>
        {s && <Check label="সক্রিয়" name="active" defaultChecked={s.active === true} />}
      </ActionForm>
      <ul className="mt-4">
        {docs.map((d) => (
          <li key={d.id}>
            <Link href={`?uid=${d.id}`} className="block border-b border-line py-3">
              {d.get('name') || d.get('email') || d.id} · {ROLES[d.get('role') as Role]?.bn ?? d.get('role')} · {d.get('active') ? 'সক্রিয়' : 'বন্ধ'}
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/admin/staff" className="inline-block py-3 text-brand-2 underline">নতুন যোগ করুন</Link>
    </div>
  );
}
