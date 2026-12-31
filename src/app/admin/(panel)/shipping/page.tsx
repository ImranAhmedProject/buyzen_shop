import Link from 'next/link';
import { ActionForm } from '@/components/admin/ActionForm';
import { Check, Field, box } from '@/components/admin/Field';
import { saveZoneAction } from '@/features/settings/actions';
import { requireStaff } from '@/lib/auth/authorize';
import { DISTRICTS } from '@/lib/db/legacy';
import { adminDb } from '@/lib/firebase/admin';

export default async function ShippingPage({ searchParams }: { searchParams: Promise<{ id?: string; done?: string }> }) {
  await requireStaff('shipping.write');
  const { id, done } = await searchParams;
  const { docs } = await adminDb().collection('shippingZones').get();
  const z = docs.find((d) => d.id === id)?.data();
  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-bold">{z ? z.name : 'নতুন ডেলিভারি জোন'}</h1>
      {done && <p role="status" className="text-brand-2">সেভ হয়েছে।</p>}
      <ActionForm key={id ?? 'new'} action={saveZoneAction}>
        <input type="hidden" name="id" value={z ? id : ''} />
        <Field label="জোনের নাম" name="name" required defaultValue={z?.name ?? ''} />
        <label className="grid gap-1 text-sm">জেলা (একাধিক বাছা যাবে)
          <select name="districts" multiple size={8} defaultValue={z?.districts ?? []} className={box}>
            {DISTRICTS.map((d: string) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <Field label="ডেলিভারি চার্জ" name="fee" type="number" min={0} required defaultValue={z?.fee ?? ''} />
        <Field label="এর বেশি অর্ডারে ফ্রি (ঐচ্ছিক)" name="freeOver" type="number" min={0} defaultValue={z?.freeOver ?? ''} />
        <Field label="সর্বনিম্ন দিন" name="etaMin" type="number" min={0} defaultValue={z?.etaMin ?? 1} />
        <Field label="সর্বোচ্চ দিন" name="etaMax" type="number" min={0} defaultValue={z?.etaMax ?? 3} />
        <Check label="চালু" name="active" defaultChecked={z ? z.active !== false : true} />
      </ActionForm>
      <ul className="mt-4">
        {docs.map((d) => (
          <li key={d.id}><Link href={`?id=${d.id}`} className="block border-b border-line py-3">{d.get('name')} · ৳{d.get('fee')} · {d.get('active') === false ? 'বন্ধ' : 'চালু'}</Link></li>
        ))}
      </ul>
    </div>
  );
}
