/* eslint-disable @next/next/no-img-element -- product images come from any host */
import Link from 'next/link';
import { SORTS, filterCards, taka, type Card } from './model';

export type ListingParams = Promise<{ q?: string; sort?: string; page?: string }>;

export function ProductGrid({ items }: { items: Card[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {items.map((p) => (
        <Link key={p.id} href={`/product/${p.slug}`} className="block rounded-xl border border-line bg-white p-3">
          <div className="aspect-square overflow-hidden rounded-lg bg-surface">
            {p.image && <img src={p.image} alt={p.name} loading="lazy" className="size-full object-cover" />}
          </div>
          <h3 className="mt-2 line-clamp-2 text-sm font-bold">{p.name}</h3>
          <p className="mt-1 font-bold text-brand-2">
            {taka(p.minPrice)}
            {p.onSale && p.regularMin > p.minPrice && <s className="ml-2 text-sm font-normal text-muted">{taka(p.regularMin)}</s>}
          </p>
          {!p.inStock && <p className="text-sm text-muted">স্টক শেষ</p>}
        </Link>
      ))}
    </div>
  );
}

export async function Listing({ title, cards, params }: { title: string; cards: Card[]; params: ListingParams }) {
  const { q = '', sort = 'new', page: requested } = await params;
  const found = filterCards(cards, { q, sort });
  const pages = Math.max(1, Math.ceil(found.length / 24));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(requested)) || 1));
  const href = (n: number) => `?${new URLSearchParams({ q, sort, page: String(n) })}`;
  return (
    <>
      <h1 className="text-2xl font-bold">{title}</h1>
      <form className="my-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} aria-label="এই তালিকায় খুঁজুন" placeholder="এই তালিকায় খুঁজুন" className="min-h-11 min-w-0 flex-1 rounded-lg border border-line bg-white px-3" />
        <select name="sort" defaultValue={sort} aria-label="সাজান" className="min-h-11 rounded-lg border border-line bg-white px-3">
          {Object.entries(SORTS).map(([value, [label]]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button className="min-h-11 rounded-lg bg-brand-2 px-4 font-bold text-white">দেখুন</button>
      </form>
      {found.length ? <ProductGrid items={found.slice((page - 1) * 24, page * 24)} /> : <p className="text-muted">কোনো পণ্য পাওয়া যায়নি।</p>}
      {pages > 1 && (
        <nav aria-label="পেজ" className="mt-6 flex justify-center gap-6">
          {page > 1 && <Link href={href(page - 1)}>← আগের</Link>}
          <span>{page.toLocaleString('bn-BD')} / {pages.toLocaleString('bn-BD')}</span>
          {page < pages && <Link href={href(page + 1)}>পরের →</Link>}
        </nav>
      )}
    </>
  );
}
