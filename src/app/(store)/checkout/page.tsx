import { CheckoutForm } from '@/features/checkout/CheckoutForm';
import { enabledMethods } from '@/features/checkout/place';
import { requireUser } from '@/lib/auth/authorize';
import { DISTRICTS, makeOrderNumber } from '@/lib/db/legacy';
import { adminDb } from '@/lib/firebase/admin';

export const metadata = { title: 'চেকআউট', robots: { index: false } };

export default async function CheckoutPage() {
  await requireUser('/checkout');
  const settings = (await adminDb().doc('settings/public').get()).data();
  const methods = enabledMethods(settings).map((id) => {
    const m = settings?.payments?.[id];
    return { id, number: m?.number ?? '', accountType: m?.accountType ?? '', note: m?.note ?? '' };
  });
  // One number per page load: resubmitting the same page can never create a second order.
  return (
    <>
      <h1 className="text-center text-2xl font-bold">চেকআউট</h1>
      <CheckoutForm methods={methods} districts={[...DISTRICTS]} orderNumber={makeOrderNumber(settings?.orderPrefix)} />
    </>
  );
}
