import { notFound } from 'next/navigation';
import { ActionForm } from '@/components/admin/ActionForm';
import { cancelOrderAction } from '@/features/customers/actions';
import { customerCanCancel } from '@/lib/db/legacy';
import { dateLabel, getOrder, statusLabel } from '@/features/customers/account';
import { requireUser } from '@/lib/auth/authorize';
import { taka } from '@/lib/money';

export const metadata = { title: 'অর্ডার', robots: { index: false } };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { uid } = await requireUser(`/account/orders/${id}`);
  const order = await getOrder(uid, id);
  if (!order) notFound();
  const { totals, address } = order;
  return (
    <>
      <h1 className="text-2xl font-bold">অর্ডার {order.orderNumber}</h1>
      <p className="mt-1">{statusLabel(order.status)} · {dateLabel(order.createdAtMs)}</p>
      <ul className="mt-4 grid gap-2">
        {order.items.map((item) => (
          <li key={item.key} className="flex justify-between gap-3 border-b border-line pb-2">
            <span>{item.name} {item.variantLabel} × {item.qty.toLocaleString('bn-BD')}</span>
            <span>{taka(item.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-right">সাবটোটাল {taka(totals.subtotal)} · ছাড় {taka(totals.discount)} · ডেলিভারি {taka(totals.shipping)}</p>
      <p className="text-right text-xl font-bold">মোট {taka(totals.total)}</p>
      <p className="mt-4 text-muted">{[address.name, address.phone, address.line1, address.area, address.upazila, address.district].filter(Boolean).join(', ')}</p>
      {customerCanCancel(order as unknown as Parameters<typeof customerCanCancel>[0]) && (
        <ActionForm action={cancelOrderAction} label="অর্ডার বাতিল করুন">
          <input type="hidden" name="id" value={order.id} />
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" required />হ্যাঁ, এই অর্ডার বাতিল করতে চাই</label>
        </ActionForm>
      )}
    </>
  );
}
