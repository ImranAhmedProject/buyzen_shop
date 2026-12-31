import Link from 'next/link';
import { ActionForm } from '@/components/admin/ActionForm';
import { Check, Field, box } from '@/components/admin/Field';
import { saveCouponAction } from '@/features/settings/actions';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';

const local = (t?: { toMillis(): number } | null) => (t ? new Date(t.toMillis() + 6 * 3600_000).toISOString().slice(0, 16) : '');

export default async function CouponsPage({ searchParams }: { searchParams: Promise<{ code?: string; done?: string }> }) {
  await requireStaff('coupons.write');
  const { code, done } = await searchParams;
  const { docs } = await adminDb().collection('coupons').limit(200).get();
  const c = docs.find((d) => d.id === code)?.data();
  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-bold">{c ? `কুপন ${code}` : 'নতুন কুপন'}</h1>
      {done && <p role="status" className="text-brand-2">সেভ হয়েছে।</p>}
      <ActionForm key={code ?? 'new'} action={saveCouponAction}>
        <input type="hidden" name="creating" value={c ? '0' : '1'} />
        <Field label="কোড" name="code" required defaultValue={c ? code : ''} readOnly={!!c} />
        <label className="grid gap-1 text-sm">ধরন
          <select name="type" defaultValue={c?.type ?? 'percent'} className={box}>
            <option value="percent">শতাংশ</option><option value="fixed">নির্দিষ্ট টাকা</option><option value="free_shipping">ফ্রি ডেলিভারি</option>
          </select>
        </label>
        <Field label="ছাড়ের মান" name="value" type="number" min={0} defaultValue={c?.value ?? ''} />
        <Field label="সর্বোচ্চ ছাড় (ঐচ্ছিক)" name="maxDiscount" type="number" min={0} defaultValue={c?.maxDiscount ?? ''} />
        <Field label="ন্যূনতম অর্ডার" name="minOrder" type="number" min={0} defaultValue={c?.minOrder ?? 0} />
        <Field label="শুরু" name="startsAt" type="datetime-local" defaultValue={local(c?.startsAt)} />
        <Field label="শেষ" name="endsAt" type="datetime-local" defaultValue={local(c?.endsAt)} />
        <Field label="মোট ব্যবহার সীমা" name="usageLimit" type="number" min={1} defaultValue={c?.usageLimit ?? ''} />
        <Field label="প্রতি কাস্টমার সীমা" name="perCustomerLimit" type="number" min={1} defaultValue={c?.perCustomerLimit ?? ''} />
        <Field label="বিবরণ" name="description" defaultValue={c?.description ?? ''} />
        <Check label="চালু" name="active" defaultChecked={c ? c.active === true : true} />
      </ActionForm>
      <ul className="mt-4">
        {docs.map((d) => (
          <li key={d.id}><Link href={`?code=${d.id}`} className="block border-b border-line py-3">{d.id} · ব্যবহার {d.get('usedCount') ?? 0} · {d.get('active') ? 'চালু' : 'বন্ধ'}</Link></li>
        ))}
      </ul>
    </div>
  );
}
