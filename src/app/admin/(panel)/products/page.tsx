import Link from 'next/link';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';
import { taka } from '@/lib/money';

const field = 'min-h-11 rounded-lg border border-line bg-white px-3';
type Row = { id: string; name?: string; sku?: string; status?: string; price?: number; type?: string };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  await requireStaff('products.write');
  const { q = '', status = '' } = await searchParams;
  const term = String(q).toLowerCase();
  const { docs } = await adminDb().collection('products').limit(500).get();
  const rows = docs.map((d): Row => ({ ...(d.data() as Omit<Row, 'id'>), id: d.id }))
    .filter((p) => (!status || p.status === status) && (!term || `${p.name} ${p.sku}`.toLowerCase().includes(term)))
    .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'bn'));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">পণ্য ({rows.length.toLocaleString('bn-BD')})</h1>
        <Link href="/admin/products/new" className="rounded-lg bg-brand-2 px-4 py-3 font-bold text-white">নতুন পণ্য</Link>
      </div>
      <form className="my-3 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} aria-label="খুঁজুন" placeholder="নাম বা SKU" className={field} />
        <select name="status" defaultValue={status} aria-label="স্ট্যাটাস" className={field}>
          <option value="">সব</option><option>published</option><option>draft</option><option>archived</option>
        </select>
        <button className={field}>ফিল্টার</button>
      </form>
      <ul className="grid gap-2">
        {rows.map((p) => (
          <li key={p.id}>
            <Link href={`/admin/products/${p.id}`} className="flex flex-wrap justify-between gap-2 rounded-lg border border-line bg-white p-3 text-sm">
              <b>{p.name}</b><span>{p.sku}</span><span>{p.type === 'variable' ? 'ভ্যারিয়েন্ট' : ''}</span><span>{p.status}</span><span>{taka(p.price ?? 0)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
