import { describe, expect, it } from 'vitest';
import { filterCards, toCard, toProduct } from '../../src/features/products/model';

const inventory = { p1: { productId: 'p1', price: 500, salePrice: 400, saleStart: null, saleEnd: null, stock: 30, reserved: 0, track: true, active: true } };
const data = { name: 'লাল শার্ট', slug: 'red-shirt', status: 'published', type: 'simple', price: 500, images: [{ url: 'https://example.com/a.jpg' }] };
const card = toCard(toProduct('p1', data, inventory, { categories: {}, brands: {} }));

describe('catalog', () => {
  it('takes the sale price and stock from inventory', () =>
    expect([card.minPrice, card.regularMin, card.onSale, card.inStock, card.discountPct]).toEqual([400, 500, true, true, 20]));
  it('searches Bangla names', () => {
    expect(filterCards([card], { q: 'শার্ট' })).toHaveLength(1);
    expect(filterCards([card], { q: 'জুতা' })).toHaveLength(0);
  });
  it('does not expose raw documents', () => expect(card).not.toHaveProperty('raw'));
});
