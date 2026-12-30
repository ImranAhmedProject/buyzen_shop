import { notFound } from 'next/navigation';
import { dateLabel, statusLabel } from '@/features/customers/account';
import { orderAction } from '@/features/orders/actions';
import { getAdminOrder } from '@/features/orders/queries';
import { requireStaff } from '@/lib/auth/authorize';
import { allowedNext, requiredPermission } from '@/lib/db/legacy';
import { taka } from '@/lib/money';
import { can, type Permission } from '@/lib/permissions';

const field = 'min-h-11 rounded-lg border border-line bg-white px-3';
const button = 'min-h-11 rounded-lg bg-brand-2 px-4 font-bold text-white';
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; done?: string }> };

export default async function AdminOrderPage({ params, searchParams }: Props) {
  const { staff } = await requireStaff('orders.read');
  const found = await getAdminOrder((await params).id);
  if (!found) notFound();
  const { order, events } = found;
  const { error, done } = await searchParams;
  const { payment: pay, totals, address } = order;
  const masked = staff.role === 'reporting';
  const next: string[] = allowedNext(order.status).filter((s: string) => can(staff, requiredPermission(s) as Permission));
  const canPay = can(staff, 'payments.verify') && !order.isLegacy && !['cancelled', 'refunded'].includes(order.status);
  const form = (kind: string, children: React.ReactNode) => (
    <form action={orderAction} className="mt-3 flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={order.id} />
      <input type="hidden" name="kind" value={kind} />
      {children}
    </form>
  );
  const check = (name: string, label: string) => <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name={name} />{label}</label>;
  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-bold">{order.orderNumber}</h1>
      <p>{statusLabel(order.status)} · {dateLabel(order.createdAtMs)}</p>
      {error && <p role="alert" className="mt-2 font-bold">করা যায়নি: {error}</p>}
      {done && <p role="status" className="mt-2 text-brand-2">সেভ হয়েছে।</p>}
      {!masked && <p className="mt-3">{[order.customer.name, order.customer.phone, address.line1, address.area, address.upazila, address.district].filter(Boolean).join(', ')}</p>}
      <ul className="mt-3">
        {order.items.map((i) => <li key={i.key} className="flex justify-between border-b border-line py-1"><span>{i.name} {i.variantLabel} × {i.qty}</span><span>{taka(i.lineTotal)}</span></li>)}
      </ul>
      <p className="mt-2 text-right">ডেলিভারি {taka(totals.shipping)} · ছাড় {taka(totals.discount)} · <b>মোট {taka(totals.total)}</b></p>
      <p className="mt-3">পেমেন্ট: {pay.method} · {pay.status}{pay.trxId && !masked && ` · TrxID ${pay.trxId} · ${pay.senderNumber}`}</p>
      {canPay && pay.method !== 'cod' && ['awaiting_verification', 'failed'].includes(pay.status) && form('verify', <>
        <input name="amount" type="number" required min={pay.amountDue} aria-label="প্রাপ্ত টাকা" placeholder={`প্রাপ্ত টাকা (${pay.amountDue})`} className={field} />
        <button className={button}>পেমেন্ট নিশ্চিত</button>
      </>)}
      {canPay && pay.method !== 'cod' && pay.status === 'awaiting_verification' && form('reject', <>
        <input name="note" required aria-label="বাতিলের কারণ" placeholder="বাতিলের কারণ" className={field} />
        <button className={field}>পেমেন্ট প্রত্যাখ্যান</button>
      </>)}
      {canPay && pay.method === 'cod' && pay.status !== 'paid' && form('cod_paid', <button className={field}>COD টাকা পেয়েছি</button>)}
      {next.length > 0 && form('status', <>
        <select name="to" required defaultValue="" aria-label="নতুন স্ট্যাটাস" className={field}>
          <option value="" disabled>নতুন স্ট্যাটাস</option>
          {next.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
        </select>
        <input name="note" aria-label="নোট" placeholder="নোট (কাস্টমার দেখতে পারে)" className={field} />
        {next.includes('delivered') && pay.method === 'cod' && pay.status !== 'paid' && check('markCodPaid', 'COD টাকা পাওয়া গেছে')}
        {next.includes('returned') && check('restock', 'ফেরত পণ্য স্টকে যোগ')}
        {next.includes('cancelled') && order.couponCode && can(staff, 'coupons.write') && check('restoreCoupon', 'কুপন ফেরত দিন')}
        <button className={button}>আপডেট</button>
      </>)}
      <h2 className="mt-6 font-bold">ইতিহাস</h2>
      <ul className="text-sm text-muted">
        {events.map((e) => <li key={e.id}>{e.type} · {e.status && statusLabel(e.status)} {e.note}</li>)}
      </ul>
    </div>
  );
}
