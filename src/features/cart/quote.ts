import { assetUrl, effectivePrice, maxOrderQty } from '../../lib/db/legacy';

export type CartItem = { p: string; v: string | null; q: number };
export type QuoteLine = CartItem & {
  name: string; variant: string; slug: string; image: string; unit: number; total: number;
  status: 'ok' | 'reduced' | 'unavailable';
};
export type Quote = { lines: QuoteLine[]; subtotal: number };
type ProductDoc = {
  status?: string; type?: string; name?: string; slug?: string; images?: { url?: string }[];
  variants?: { id: string; active?: boolean; optionValues?: Record<string, string> }[];
};

export const stockKey = ({ p, v }: CartItem) => (v ? `${p}__${v}` : p);

/** Prices and limits come only from the database documents, never from the browser. */
export function quoteLines(items: CartItem[], products: Map<string, ProductDoc | undefined>, stock: Map<string, object | undefined>, nowMs = Date.now()): Quote {
  const lines = items.map((item): QuoteLine => {
    const found = products.get(item.p);
    const product = found?.status === 'published' ? found : undefined;
    const inv = stock.get(stockKey(item));
    const variant = product?.variants?.find((x) => x.id === item.v && x.active !== false);
    const valid = !!product && !!inv && (product.type === 'variable' ? !!variant : !item.v);
    const q = valid ? Math.min(item.q, maxOrderQty(inv)) : 0;
    const unit: number = valid ? effectivePrice(inv, nowMs) : 0;
    return {
      p: item.p, v: item.v, q, unit, total: unit * q,
      name: product?.name ?? 'পণ্যটি আর পাওয়া যাচ্ছে না', slug: product?.slug ?? item.p,
      variant: Object.values(variant?.optionValues ?? {}).join(' / '),
      image: assetUrl(product?.images?.[0]?.url),
      status: q === 0 ? 'unavailable' : q < item.q ? 'reduced' : 'ok',
    };
  });
  return { lines, subtotal: lines.reduce((sum, line) => sum + line.total, 0) };
}
