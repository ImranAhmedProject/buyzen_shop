import { ActionForm } from '@/components/admin/ActionForm';
import { Check, Field, box } from '@/components/admin/Field';
import { savePaymentsAction } from '@/features/settings/actions';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  await requireStaff('settings.write');
  const pay = (await adminDb().doc('settings/public').get()).data()?.payments ?? {};
  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-bold">পেমেন্ট সেটিংস</h1>
      {(await searchParams).done && <p role="status" className="text-brand-2">সেভ হয়েছে।</p>}
      <ActionForm action={savePaymentsAction}>
        <Check label="ক্যাশ অন ডেলিভারি" name="pay_cod_enabled" defaultChecked={pay.cod?.enabled !== false} />
        {(['bkash', 'nagad'] as const).map((w) => (
          <fieldset key={w} className="grid gap-2 rounded-lg border border-line p-3">
            <legend className="font-bold">{w === 'bkash' ? 'বিকাশ' : 'নগদ'}</legend>
            <Check label="চালু" name={`pay_${w}_enabled`} defaultChecked={pay[w]?.enabled === true} />
            <Field label="নম্বর" name={`pay_${w}_number`} type="tel" defaultValue={pay[w]?.number ?? ''} />
            <label className="grid gap-1 text-sm">অ্যাকাউন্টের ধরন
              <select name={`pay_${w}_type`} defaultValue={pay[w]?.accountType ?? 'Personal'} className={box}>
                <option>Personal</option><option>Agent</option><option>Merchant</option>
              </select>
            </label>
            <Field label="কাস্টমারের জন্য নির্দেশনা" name={`pay_${w}_note`} defaultValue={pay[w]?.note ?? ''} />
          </fieldset>
        ))}
      </ActionForm>
    </div>
  );
}
