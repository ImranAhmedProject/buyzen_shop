import 'server-only';
import { ORDER_STATUS, normalizeOrder } from '@/lib/db/legacy';
import { adminDb } from '@/lib/firebase/admin';

export type OrderView = {
  id: string; orderNumber: string; status: string; createdAtMs: number;
  totals: { subtotal: number; discount: number; shipping: number; total: number };
  items: { key: string; name: string; variantLabel: string; qty: number; lineTotal: number }[];
  payment?: { method?: string };
  address: Partial<Record<'name' | 'phone' | 'district' | 'upazila' | 'area' | 'line1', string>>;
};

const view = (id: string, data: object) => normalizeOrder(id, data) as unknown as OrderView;
export const statusLabel = (status: string) => (ORDER_STATUS as Record<string, { bn: string }>)[status]?.bn ?? status;
export const dateLabel = (ms: number) => (ms ? new Date(ms).toLocaleDateString('bn-BD', { timeZone: 'Asia/Dhaka' }) : '');

export const getProfile = async (uid: string) => (await adminDb().doc(`users/${uid}`).get()).data();

export async function getOrders(uid: string) {
  const { docs } = await adminDb().collection('orders').where('userId', '==', uid).limit(200).get();
  return docs.map((d) => view(d.id, d.data())).sort((a, b) => b.createdAtMs - a.createdAtMs);
}

/** Returns an order only to its owner. */
export async function getOrder(uid: string, id: string) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) return null;
  const data = (await adminDb().doc(`orders/${id}`).get()).data();
  return data && data.userId === uid ? view(id, data) : null;
}
