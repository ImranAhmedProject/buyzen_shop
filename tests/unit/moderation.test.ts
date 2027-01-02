import { describe, expect, it } from 'vitest';
import { moderateReview, replyTicket, setRestriction } from '../../src/features/moderation/save';
import { fakeDb } from '../helpers/fakeDb';

const admin = { uid: 's', role: 'super_admin', email: 'a@b.com' };

describe('moderation', () => {
  it('restricts a customer only with a reason and permission', async () => {
    const { db, store } = fakeDb({ 'users/u1': { email: 'c@b.com' } });
    expect(await setRestriction(db, admin, { id: 'u1', restrict: '1', reason: '' })).not.toBeNull();
    expect(await setRestriction(db, { ...admin, role: 'reporting' }, { id: 'u1', restrict: '1', reason: 'Fake orders' })).not.toBeNull();
    expect(await setRestriction(db, admin, { id: 'u1', restrict: '1', reason: 'Fake orders' })).toBeNull();
    expect(store.get('users/u1')?.restricted).toBe(true);
  });
  it('recounts the product rating on approval', async () => {
    const { db, store } = fakeDb({ 'reviews/p1__u1': { productId: 'p1', userId: 'u1', rating: 4, status: 'pending' }, 'products/p1': { name: 'Shirt' } });
    expect(await moderateReview(db, admin, { id: 'p1__u1', to: 'approved' })).toBeNull();
    expect(store.get('products/p1')).toMatchObject({ ratingCount: 1, ratingAvg: 4 });
  });
  it('replies to a ticket and notifies the customer', async () => {
    const { db, store } = fakeDb({ 'supportTickets/TK-1': { userId: 'u1', subject: 'Help', status: 'open' } });
    expect(await replyTicket(db, admin, { id: 'TK-1', text: 'Sure', close: 'on' })).toBeNull();
    expect(store.get('supportTickets/TK-1')?.status).toBe('closed');
    expect([...store.keys()].some((k) => k.startsWith('users/u1/notifications/'))).toBe(true);
  });
});
