import { describe, expect, it } from 'vitest';
import { savePage } from '../../src/features/content/save';
import { fakeDb } from '../helpers/fakeDb';

const admin = { uid: 's', role: 'super_admin', email: 'a@b.com' };
const input = { isNew: '1', slug: 'about-us', title: 'About', body: 'Hello', visible: 'on', footer: 'on' };

describe('CMS pages', () => {
  it('creates once and rejects bad addresses and unauthorised roles', async () => {
    const { db, store } = fakeDb({});
    expect(await savePage(db, admin, input)).toBeNull();
    expect(store.get('pages/about-us')).toMatchObject({ title: 'About', footer: true });
    expect(await savePage(db, admin, input)).not.toBeNull();
    expect(await savePage(db, admin, { ...input, slug: '../x' })).not.toBeNull();
    expect(await savePage(db, { ...admin, role: 'reporting' }, { ...input, slug: 'x' })).not.toBeNull();
  });
});
