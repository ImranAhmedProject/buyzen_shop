import { loadDashboard } from '@/features/analytics/dashboard';
import { requireStaff } from '@/lib/auth/authorize';
import { taka } from '@/lib/money';

export default async function AdminHomePage() {
  const { staff } = await requireStaff();
  const { sales, low, customers } = await loadDashboard(staff);
  const n = (value: number) => value.toLocaleString('bn-BD');
  const cards: [string, string][] = [
    ...(sales ? [
      ['আজকের বিক্রি', taka(sales.today.sales)], ['৭ দিনের বিক্রি', taka(sales.week.sales)], ['৩০ দিনের বিক্রি', taka(sales.month.sales)],
      ['৩০ দিনের অর্ডার', n(sales.month.count)], ['গড় অর্ডার মূল্য', taka(sales.month.aov)], ['৩০ দিনে আদায়', taka(sales.month.received)],
      ['পেন্ডিং অর্ডার', n(sales.pending)], ['পেমেন্ট যাচাই বাকি', n(sales.verify)],
    ] as [string, string][] : []),
    ...(low ? [['কম স্টক', n(low.length)] as [string, string]] : []),
    ...(customers !== null ? [['কাস্টমার', n(customers)] as [string, string]] : []),
  ];
  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-bold">ড্যাশবোর্ড</h1>
      <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map(([label, value]) => (
          <li key={label} className="rounded-xl border border-line bg-white p-3">
            <p className="text-sm text-muted">{label}</p><p className="text-xl font-bold">{value}</p>
          </li>
        ))}
      </ul>
      {sales && sales.top.length > 0 && (
        <>
          <h2 className="mt-6 font-bold">বেশি বিক্রি (৩০ দিন)</h2>
          <ul className="text-sm">{sales.top.map((p) => <li key={p.key} className="border-b border-line py-2">{p.name} · {n(p.qty)}টি · {taka(p.revenue)}</li>)}</ul>
        </>
      )}
      {low && low.length > 0 && (
        <>
          <h2 className="mt-6 font-bold">কম স্টকের পণ্য</h2>
          <ul className="text-sm">{low.slice(0, 10).map((r) => <li key={r.id} className="border-b border-line py-2">{r.id} · বাকি {n(r.left)}</li>)}</ul>
        </>
      )}
    </div>
  );
}
