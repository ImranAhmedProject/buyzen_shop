import Link from 'next/link';
import { dateLabel, statusLabel } from '@/features/customers/account';
import { listOrders } from '@/features/orders/queries';
import { requireStaff } from '@/lib/auth/authorize';
import { ORDER_STATUS } from '@/lib/db/legacy';
import { taka } from '@/lib/money';

const field = 'min-h-11 rounded-lg border border-line bg-white px-3';
const payStates = ['unpaid', 'awaiting_verification', 'paid', 'failed', 'refunded'];

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; pay?: string }> }) {
  const { staff } = await requireStaff('orders.read');
  const { q = '', status = '', pay = '' } = await searchParams;
  const masked = staff.role === 'reporting'; // reporting needs figures, not customer details
  const term = String(q).trim().toUpperCase();
  const orders = (await listOrders()).filter((o) =>
    (!status || o.status === status) && (!pay || o.payment.status === pay) &&
    (!term || o.orderNumber.toUpperCase().includes(term) || (!masked && !!o.customer.phone?.includes(term))));
  return (
    <>
      <h1 className="text-xl font-bold">অর্ডার ({orders.length.toLocaleString('bn-BD')})</h1>
      <form className="my-3 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} aria-label="খুঁজুন" placeholder="অর্ডার নম্বর বা ফোন" className={field} />
        <select name="status" defaultValue={status} aria-label="স্ট্যাটাস" className={field}>
          <option value="">সব স্ট্যাটাস</option>
          {Object.keys(ORDER_STATUS).map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
        </select>
        <select name="pay" defaultValue={pay} aria-label="পেমেন্ট" className={field}>
          <option value="">সব পেমেন্ট</option>
          {payStates.map((s) => <option key={s}>{s}</option>)}
        </select>
        <button className="min-h-11 rounded-lg bg-brand-2 px-4 font-bold text-white">ফিল্টার</button>
      </form>
      <ul className="grid gap-2">
        {orders.map((o) => (
          <li key={o.id}>
            <Link href={`/admin/orders/${o.id}`} className="flex flex-wrap justify-between gap-2 rounded-lg border border-line bg-white p-3 text-sm">
              <b>{o.orderNumber}</b>
              <span>{dateLabel(o.createdAtMs)}</span>
              <span>{masked ? '' : o.customer.name}</span>
              <span>{statusLabel(o.status)}</span>
              <span>{o.payment.method} · {o.payment.status}</span>
              <b>{taka(o.totals.total)}</b>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
