import { describe, expect, it } from 'vitest';
import { cancelOrder, saveTicket } from '../../src/features/customers/save';
import { fakeDb } from '../helpers/fakeDb';

const order = {
  schemaVersion: 2, orderNumber: 'O1', userId: 'u1', status: 'pending', itemOrder: ['p1'], totals: { total: 100 },
  items: { p1: { productId: 'p1', qty: 1 } }, payment: { method: 'cod', status: 'unpaid' },
};

describe('customer actions', () => {
  it('lets only the owner cancel a pending order, once', async () => {
    const { db, store } = fakeDb({ 'orders/O1': order, 'inventory/p1': { track: true, reserved: 1 } });
    expect(await cancelOrder(db, 'intruder', { id: 'O1' })).not.toBeNull();
    expect(await cancelOrder(db, 'u1', { id: 'O1' })).toBeNull();
    expect(store.get('orders/O1')?.status).toBe('cancelled');
    expect(await cancelOrder(db, 'u1', { id: 'O1' })).not.toBeNull();
  });
  it('refuses replies on someone else’s ticket', async () => {
    const { db } = fakeDb({ 'supportTickets/TK-1': { userId: 'u1' } });
    expect(await saveTicket(db, 'intruder', { id: 'TK-1', message: 'let me in' })).not.toBeNull();
  });
});
