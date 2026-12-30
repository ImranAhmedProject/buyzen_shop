import 'server-only';
import type { OrderView } from '@/features/customers/account';
import { normalizeOrder } from '@/lib/db/legacy';
import { adminDb } from '@/lib/firebase/admin';

export type AdminOrder = OrderView & {
  customer: { name?: string; phone?: string };
  payment: { method: string; status: string; trxId?: string; senderNumber?: string; amountDue: number };
  couponCode: string; isLegacy: boolean;
};
const view = (id: string, data: object) => normalizeOrder(id, data) as unknown as AdminOrder;

export async function listOrders() {
  const orders = adminDb().collection('orders');
  // Old-format orders only have `timestamp`, so they need their own query.
  const [current, legacy] = await Promise.all([
    orders.orderBy('createdAt', 'desc').limit(300).get(), orders.orderBy('timestamp', 'desc').limit(100).get(),
  ]);
  const byId = new Map([...current.docs, ...legacy.docs].map((d) => [d.id, view(d.id, d.data())]));
  return [...byId.values()].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
}

export async function getAdminOrder(id: string) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) return null;
  const ref = adminDb().doc(`orders/${id}`);
  const [doc, events] = await Promise.all([ref.get(), ref.collection('events').orderBy('createdAt').get()]);
  const data = doc.data();
  return data ? { order: view(id, data), events: events.docs.map((e) => ({ id: e.id, ...(e.data() as { type?: string; status?: string; note?: string }) })) } : null;
}
