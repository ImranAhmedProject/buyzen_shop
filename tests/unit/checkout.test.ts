import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { placeOrder } from '../../src/features/checkout/place';

type Doc = Record<string, unknown>;
function fakeDb(seed: Record<string, Doc>) {
  const store = new Map(Object.entries(seed));
  const snap = (path: string) => ({ id: path.split('/')[1], data: () => store.get(path) });
  const db = {
    doc: (path: string) => ({ path }),
    collection: (name: string) => ({ name }),
    runTransaction: async (run: (tx: object) => Promise<unknown>) => {
      const writes: [string, Doc][] = [];
      const save = (ref: { path: string }, data: Doc) => writes.push([ref.path, data]);
      const result = await run({
        get: async (ref: { path?: string; name?: string }) =>
          ref.path ? snap(ref.path) : { docs: [...store.keys()].filter((k) => k.startsWith(`${ref.name}/`)).map(snap) },
        set: save, create: save, update: save,
      });
      for (const [path, data] of writes) store.set(path, { ...store.get(path), ...data });
      return result;
    },
  };
  return { db: db as unknown as Firestore, store };
}
const setup = () => fakeDb({
  'users/u1': { email: 'a@b.com' },
  'settings/public': { payments: { bkash: { enabled: true } } },
  'products/p1': { status: 'published', type: 'simple', name: 'Shirt' },
  'inventory/p1': { productId: 'p1', price: 400, stock: 5, reserved: 0, track: true, active: true },
  'shippingZones/z1': { name: 'Dhaka', districts: ['Dhaka'], fee: 60, active: true },
});
const input = {
  items: [{ p: 'p1', v: null, q: 2 }], coupon: '', orderNumber: 'SV-261230-ABC234',
  form: { name: 'Rahim', phone: '01712345678', district: 'Dhaka', line1: 'House 1, Road 2', method: 'bkash', trxId: 'ABC123XYZ', senderNumber: '01812345678' },
};

describe('checkout', () => {
  it('previews server totals without writing', async () => {
    const { db, store } = setup();
    expect(await placeOrder(db, 'u1', { ...input, expectTotal: null })).toMatchObject({ ok: true, placed: false, totals: { total: 860 } });
    expect(store.has('orders/SV-261230-ABC234')).toBe(false);
  });
  it('writes once, awaiting payment verification, even when resubmitted', async () => {
    const { db, store } = setup();
    await placeOrder(db, 'u1', { ...input, expectTotal: 860 });
    const first = store.get('orders/SV-261230-ABC234');
    expect(first).toMatchObject({ status: 'pending', payment: { status: 'awaiting_verification' } });
    expect(store.get('inventory/p1')?.lastOrderId).toBe(input.orderNumber);
    expect(await placeOrder(db, 'u1', { ...input, expectTotal: 860 })).toMatchObject({ ok: true, placed: true });
    expect(store.get('orders/SV-261230-ABC234')).toBe(first);
  });
  it('refuses a stale total, too much quantity and a reused TrxID', async () => {
    const { db, store } = setup();
    expect((await placeOrder(db, 'u1', { ...input, expectTotal: 1 })).ok).toBe(false);
    expect((await placeOrder(db, 'u1', { ...input, items: [{ p: 'p1', v: null, q: 6 }], expectTotal: null })).ok).toBe(false);
    store.set('paymentTrx/ABC123XYZ', { orderId: 'other' });
    expect((await placeOrder(db, 'u1', { ...input, expectTotal: 860 })).ok).toBe(false);
    expect(store.has('orders/SV-261230-ABC234')).toBe(false);
  });
});
