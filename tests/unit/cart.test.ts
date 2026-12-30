import { describe, expect, it } from 'vitest';
import { quoteLines } from '../../src/features/cart/quote';

const inv = { price: 500, salePrice: 400, saleStart: null, saleEnd: null, stock: 5, reserved: 2, track: true, active: true };
const products = new Map([['a', { status: 'published', type: 'simple', name: 'A' }], ['d', { status: 'draft', type: 'simple', name: 'Secret' }]]);
const stock = new Map([['a', inv], ['d', inv]]);

describe('cart quote', () => {
  it('uses the sale price and limits quantity to unreserved stock', () => {
    const { lines, subtotal } = quoteLines([{ p: 'a', v: null, q: 10 }], products, stock);
    expect([lines[0]?.q, lines[0]?.status, subtotal]).toEqual([3, 'reduced', 1200]);
  });
  it('charges nothing for drafts, unknown items or invented variants, and hides draft names', () => {
    const { lines, subtotal } = quoteLines([{ p: 'd', v: null, q: 1 }, { p: 'x', v: null, q: 1 }, { p: 'a', v: 'fake', q: 1 }], products, stock);
    expect(lines.map((l) => l.status)).toEqual(['unavailable', 'unavailable', 'unavailable']);
    expect([subtotal, lines[0]?.name.includes('Secret')]).toEqual([0, false]);
  });
});
