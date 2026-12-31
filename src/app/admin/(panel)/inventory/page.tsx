import { ActionForm } from '@/components/admin/ActionForm';
import { adjustStockAction } from '@/features/inventory/actions';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';
import { can } from '@/lib/permissions';

const box = 'min-h-11 w-full rounded-lg border border-line bg-white px-3';
const actions = [
  ['add:restock', 'যোগ: নতুন মাল'], ['add:correction', 'যোগ: সংশোধন'], ['remove:damage', 'বাদ: নষ্ট'], ['remove:loss', 'বাদ: হারানো'],
  ['remove:correction', 'বাদ: সংশোধন'], ['set:count', 'গুনে যা পাওয়া গেল'],
];

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { staff } = await requireStaff('inventory.read');
  const db = adminDb();
  const [inventory, products, moves, settings] = await Promise.all([
    db.collection('inventory').limit(1000).get(), db.collection('products').limit(500).get(),
    db.collection('inventoryMovements').orderBy('createdAt', 'desc').limit(30).get(), db.doc('settings/public').get(),
  ]);
  const names = new Map(products.docs.map((d) => [d.id, d.get('name') as string]));
  const limit: number = settings.get('lowStockThreshold') ?? 5;
  const rows = inventory.docs.map((d) => {
    const { productId, sku = '', stock = 0, reserved = 0, track, lowStockThreshold } = d.data();
    const low = track === true && stock - reserved <= (lowStockThreshold ?? limit);
    return { key: d.id, label: `${names.get(productId) ?? d.id}${sku ? ` (${sku})` : ''}`, stock, reserved, track: track === true, low };
  }).sort((a, b) => Number(b.low) - Number(a.low) || a.label.localeCompare(b.label, 'bn'));
  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-bold">ইনভেন্টরি</h1>
      <p className="text-muted">কম স্টক: {rows.filter((r) => r.low).length.toLocaleString('bn-BD')}</p>
      {(await searchParams).done && <p role="status" className="text-brand-2">সেভ হয়েছে।</p>}
      {can(staff, 'inventory.adjust') && (
        <ActionForm action={adjustStockAction}>
          <select name="key" required aria-label="পণ্য" className={box}>{rows.filter((r) => r.track).map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</select>
          <select name="action" aria-label="কাজ" className={box}>{actions.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
          <input name="qty" type="number" min={0} required aria-label="পরিমাণ" placeholder="পরিমাণ" className={box} />
          <input name="note" aria-label="নোট" placeholder="নোট" className={box} />
        </ActionForm>
      )}
      <ul className="mt-4 grid gap-1 text-sm">
        {rows.map((r) => (
          <li key={r.key} className="flex justify-between gap-3 border-b border-line py-2">
            <span>{r.label}{r.low && <b> · কম স্টক</b>}</span><span>স্টক {r.stock} · রিজার্ভ {r.reserved}</span>
          </li>
        ))}
      </ul>
      <h2 className="mt-6 font-bold">সাম্প্রতিক পরিবর্তন</h2>
      <ul className="text-sm text-muted">
        {moves.docs.map((d) => <li key={d.id}>{d.get('sku') || d.get('key')} · {d.get('type')} · {d.get('delta')} → {d.get('stockAfter')} · {d.get('actorEmail')}</li>)}
      </ul>
    </div>
  );
}
