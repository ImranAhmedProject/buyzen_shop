import { FieldValue } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { changeStock } from '../../src/features/inventory/run';
import { fakeDb } from '../helpers/fakeDb';

const admin = { uid: 's', role: 'super_admin', email: 'a@b.com' };
const input = { key: 'p1', action: 'add:restock', qty: '5', note: '' };
const setup = () => fakeDb({ 'inventory/p1': { productId: 'p1', stock: 3, reserved: 0, track: true } });

describe('stock change', () => {
  it('adds stock and records a movement and audit log', async () => {
    const { db, store } = setup();
    expect(await changeStock(db, admin, input)).toBeNull();
    expect(store.get('inventory/p1')?.stock).toEqual(FieldValue.increment(5));
    expect(['inventoryMovements/', 'auditLogs/'].every((p) => [...store.keys()].some((k) => k.startsWith(p)))).toBe(true);
  });
  it('refuses going below zero and roles without permission', async () => {
    const { db } = setup();
    expect(await changeStock(db, admin, { ...input, action: 'remove:loss', qty: '9' })).toContain('below_zero');
    expect(await changeStock(db, { ...admin, role: 'reporting' }, input)).toContain('forbidden');
  });
});
