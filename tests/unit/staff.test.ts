import { describe, expect, it } from 'vitest';
import { saveStaff } from '../../src/features/staff/save';
import { fakeDb } from '../helpers/fakeDb';

const boss = { uid: 'boss', role: 'super_admin', email: 'boss@b.com' };
const seed = () => fakeDb({ 'staff/boss': { role: 'super_admin', active: true, email: 'boss@b.com', name: 'Boss' } });
const uid = 'abcdefghij1234567890ABCDEFGH';
const add = { creating: '1', uid, email: 'new@b.com', name: 'New', role: 'order_manager' };

describe('staff management', () => {
  it('lets only a Super Admin add staff', async () => {
    const { db, store } = seed();
    expect(await saveStaff(db, { ...boss, role: 'store_admin' }, add)).toContain('forbidden');
    expect(await saveStaff(db, boss, add)).toBeNull();
    expect(store.get(`staff/${uid}`)).toMatchObject({ role: 'order_manager', active: true });
  });
  it('cannot switch off or demote yourself', async () => {
    const { db, store } = seed();
    expect(await saveStaff(db, boss, { creating: '0', uid: 'boss', email: 'boss@b.com', name: 'Boss', role: 'reporting' })).toContain('self_change');
    expect(store.get('staff/boss')?.role).toBe('super_admin');
  });
});
