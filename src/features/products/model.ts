import { normalizeProduct, normalizeText } from '../../lib/db/legacy';

export type Card = {
  id: string; slug: string; name: string; image: string; minPrice: number; maxPrice: number; regularMin: number;
  discountPct: number; onSale: boolean; inStock: boolean; categoryId: string; categoryName: string;
  brandId: string; brandName: string; tags: string[]; featured: boolean; createdAtMs: number; soldCount: number;
};
export type Normalized = Card & {
  images: { url: string; alt?: string }[]; shortDescription: string; description: string; highlights: string[];
  specs: { label: string; value: string }[]; units: { label: string; variantId: string | null; inv: object | null }[]; seoTitle: string; seoDescription: string;
};
type Docs = Record<string, object>;

export const toProduct = (id: string, data: object, inventory: Docs, ctx: { categories: Docs; brands: Docs }) =>
  normalizeProduct(id, data, inventory, ctx) as unknown as Normalized;

/** Whitelist: the raw product and inventory documents never leave the server. */
export const toCard = (p: Normalized): Card => ({
  id: p.id, slug: p.slug, name: p.name, image: p.image, minPrice: p.minPrice, maxPrice: p.maxPrice,
  regularMin: p.regularMin, discountPct: p.discountPct, onSale: p.onSale, inStock: p.inStock,
  categoryId: p.categoryId, categoryName: p.categoryName, brandId: p.brandId, brandName: p.brandName,
  tags: p.tags, featured: p.featured, createdAtMs: p.createdAtMs || 0, soldCount: p.soldCount,
});

type Compare = (a: Card, b: Card) => number;
export const SORTS = {
  new: ['নতুন', (a, b) => b.createdAtMs - a.createdAtMs],
  price_asc: ['দাম: কম থেকে বেশি', (a, b) => a.minPrice - b.minPrice],
  price_desc: ['দাম: বেশি থেকে কম', (a, b) => b.minPrice - a.minPrice],
  popular: ['জনপ্রিয়', (a, b) => b.soldCount - a.soldCount],
} satisfies Record<string, [string, Compare]>;

export function filterCards(cards: Card[], { q = '', sort = 'new' }: { q?: string; sort?: string }) {
  const words: string[] = String(normalizeText(String(q))).split(/\s+/).filter(Boolean);
  const compare = (SORTS[sort as keyof typeof SORTS] ?? SORTS.new)[1] as Compare;
  return cards
    .filter((p) => {
      const text = String(normalizeText([p.name, p.brandName, p.categoryName, ...p.tags].join(' ')));
      return words.every((word) => text.includes(word));
    })
    .sort(compare);
}

export { taka } from '../../lib/money';
