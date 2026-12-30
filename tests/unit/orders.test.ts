import { FieldValue } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { runOrderAction } from '../../src/features/orders/run';
import { fakeDb } from '../helpers/fakeDb';

const id = 'SV-261230-ABC234';
const setup = () => fakeDb({
  [`orders/${id}`]: {
    schemaVersion: 2, orderNumber: id, userId: 'u1', status: 'processing', itemOrder: ['p1'], totals: { total: 860 },
    items: { p1: { productId: 'p1', name: 'Shirt', qty: 2, lineTotal: 800 } },
    payment: { method: 'bkash', status: 'awaiting_verification', amountDue: 860 },
  },
  'inventory/p1': { productId: 'p1', stock: 5, reserved: 2, track: true },
});
const admin = { uid: 's', role: 'super_admin', email: 'a@b.com' };

describe('admin order actions', () => {
  it('deducts stock once when shipped and writes an audit log', async () => {
    const { db, store } = setup();
    expect(await runOrderAction(db, admin, { id, kind: 'status', to: 'shipped' })).toBeNull();
    expect(store.get('inventory/p1')?.stock).toEqual(FieldValue.increment(-2));
    expect([...store.keys()].some((k) => k.startsWith('auditLogs/'))).toBe(true);
    expect(await runOrderAction(db, admin, { id, kind: 'status', to: 'shipped' })).not.toBeNull();
  });
  it('needs the full amount to verify a payment', async () => {
    const { db, store } = setup();
    expect(await runOrderAction(db, admin, { id, kind: 'verify', amount: 500 })).not.toBeNull();
    expect(await runOrderAction(db, admin, { id, kind: 'verify', amount: 860 })).toBeNull();
    expect(store.get(`orders/${id}`)?.payment).toMatchObject({ status: 'paid' });
  });
  it('blocks the reporting role', async () => {
    const { db, store } = setup();
    const reporting = { ...admin, role: 'reporting' };
    expect(await runOrderAction(db, reporting, { id, kind: 'status', to: 'cancelled' })).not.toBeNull();
    expect(await runOrderAction(db, reporting, { id, kind: 'verify', amount: 860 })).not.toBeNull();
    expect(store.get(`orders/${id}`)?.status).toBe('processing');
  });
});
