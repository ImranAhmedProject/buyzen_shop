import { describe, expect, it } from 'vitest';
import { saveSimpleProduct } from '../../src/features/products/save';
import { fakeDb } from '../helpers/fakeDb';

const admin = { uid: 's', role: 'super_admin', email: 'a@b.com' };
const input = { name: 'Red Shirt', slug: 'red-shirt', status: 'published', categoryId: '', brandId: '', sku: 'RS-1', price: '500', salePrice: '', stock: '10', images: JSON.stringify([{ url: 'https://example.com/a.jpg', alt: 'front' }, { url: 'javascript:alert(1)' }]) };

describe('product save', () => {
  it('creates product, stock, indexes and audit log; drops unsafe image links', async () => {
    const { db, store } = fakeDb({});
    expect(await saveSimpleProduct(db, admin, 'p1', 'create', input)).toBeNull();
    expect(store.get('products/p1')).toMatchObject({ name: 'Red Shirt', price: 500, images: [{ url: 'https://example.com/a.jpg', alt: 'front' }] });
    expect(store.get('inventory/p1')).toMatchObject({ stock: 10, reserved: 0, price: 500 });
    expect(store.get('slugIndex/red-shirt')).toEqual({ productId: 'p1' });
    expect([...store.keys()].some((k) => k.startsWith('auditLogs/'))).toBe(true);
  });
  it('edits without touching stock or hidden fields', async () => {
    const { db, store } = fakeDb({
      'products/p1': { ...input, price: 500, images: [], type: 'simple', schemaVersion: 2, specs: [{ label: 'Size', value: 'M' }] },
      'inventory/p1': { productId: 'p1', price: 500, stock: 7, reserved: 2, track: true },
    });
    expect(await saveSimpleProduct(db, admin, 'p1', 'update', { ...input, price: '450', stock: '999' })).toBeNull();
    expect(store.get('inventory/p1')).toMatchObject({ price: 450, stock: 7, reserved: 2 });
    expect(store.get('products/p1')).toMatchObject({ specs: [{ label: 'Size', value: 'M' }] });
  });
  it('refuses a taken slug and a role without permission', async () => {
    const { db, store } = fakeDb({ 'slugIndex/red-shirt': { productId: 'other' } });
    expect(await saveSimpleProduct(db, admin, 'p1', 'create', input)).toContain('slug');
    expect(await saveSimpleProduct(db, { ...admin, role: 'reporting' }, 'p2', 'create', { ...input, slug: 'x-1' })).not.toBeNull();
    expect(store.has('products/p1') || store.has('products/p2')).toBe(false);
  });
});
