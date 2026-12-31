import { describe, expect, it } from 'vitest';
import { saveCoupon, savePayments, saveZone } from '../../src/features/settings/save';
import { fakeDb } from '../helpers/fakeDb';

const admin = { uid: 's', role: 'super_admin', email: 'a@b.com' };

describe('admin settings', () => {
  it('creates a coupon once', async () => {
    const { db, store } = fakeDb({});
    const input = { creating: '1', code: 'eid10', type: 'percent', value: '10', minOrder: '0', active: 'on' };
    expect(await saveCoupon(db, admin, input)).toBeNull();
    expect(store.get('coupons/EID10')).toMatchObject({ value: 10, active: true, usedCount: 0 });
    expect(await saveCoupon(db, admin, input)).not.toBeNull();
  });
  it('creates a delivery zone', async () => {
    const { db, store } = fakeDb({});
    expect(await saveZone(db, admin, { id: '', name: 'Dhaka City', fee: '60', etaMin: '1', etaMax: '2', active: 'on' }, ['Dhaka'])).toBeNull();
    expect(store.get('shippingZones/dhaka-city')).toMatchObject({ fee: 60, districts: ['Dhaka'], active: true });
  });
  it('saves a bKash number without touching other settings, and blocks other roles', async () => {
    const { db, store } = fakeDb({ 'settings/public': { storeName: 'BuyZen Shop', payments: { cod: { enabled: true } } } });
    const input = { pay_cod_enabled: 'on', pay_bkash_enabled: 'on', pay_bkash_number: '01712345678', pay_bkash_type: 'Personal' };
    expect(await savePayments(db, admin, input)).toBeNull();
    expect(store.get('settings/public')).toMatchObject({ storeName: 'BuyZen Shop', payments: { bkash: { enabled: true } } });
    expect(await savePayments(db, { ...admin, role: 'reporting' }, input)).not.toBeNull();
  });
});
