import 'server-only';
import { normalizeOrder, summarize, topProducts } from '@/lib/db/legacy';
import { adminDb } from '@/lib/firebase/admin';
import { can, type Permission, type Staff } from '@/lib/permissions';

const DAY = 86_400_000;
const count = async (query: FirebaseFirestore.Query) => (await query.count().get()).data().count;

/** Every figure comes from stored data, and only for what the role may see. */
export async function loadDashboard(staff: Staff) {
  const db = adminDb();
  const has = (p: Permission) => can(staff, p);
  const today = Date.parse(`${new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' })}T00:00:00+06:00`);
  let sales = null;
  if (has('orders.read')) {
    const orders = db.collection('orders');
    const [recent, pending, verify] = await Promise.all([
      orders.where('createdAt', '>=', new Date(today - 29 * DAY)).get(),
      count(orders.where('status', '==', 'pending')),
      count(orders.where('payment.status', '==', 'awaiting_verification')),
    ]);
    const list = recent.docs.map((d) => normalizeOrder(d.id, d.data()));
    const since = (ms: number) => summarize(list.filter((o) => o.createdAtMs >= ms));
    const top = topProducts(list) as { key: string; name: string; qty: number; revenue: number }[];
    sales = { today: since(today), week: since(today - 6 * DAY), month: summarize(list), top, pending, verify };
  }
  let low: { id: string; left: number }[] | null = null;
  if (has('inventory.read')) {
    const limit: number = (await db.doc('settings/public').get()).get('lowStockThreshold') ?? 5;
    low = (await db.collection('inventory').where('track', '==', true).get()).docs
      .map((d) => ({ id: d.get('sku') || d.id, left: (d.get('stock') ?? 0) - (d.get('reserved') ?? 0), max: d.get('lowStockThreshold') ?? limit }))
      .filter((r) => r.left <= r.max);
  }
  const customers = has('customers.read') ? await count(db.collection('users')) : null;
  return { sales, low, customers };
}
