/* eslint-disable @next/next/no-img-element -- CMS images come from any host */
import Link from 'next/link';
import type { getCatalog } from '@/features/products/catalog';
import type { Section, Tile } from '@/features/content/site';
import { ProductGrid } from '@/features/products/Listing';
import { SORTS } from '@/features/products/model';
import { renderMarkdown } from '@/lib/db/legacy';
import { Newsletter } from './Footer';

type Catalog = Awaited<ReturnType<typeof getCatalog>>;
const href = (link?: string) => link?.replace(/^#\//, '/') || '/shop';
const chip = 'rounded-full border border-line bg-white px-4 py-3';

function picks({ cards, categories }: Catalog, s: Section) {
  const inCategory = new Set(categories.filter((c) => c.id === s.categoryId || c.parentId === s.categoryId).map((c) => c.id));
  const sources: Record<string, Catalog['cards']> = {
    newest: [...cards].sort(SORTS.new[1]), bestsellers: cards.filter((p) => p.soldCount > 0).sort(SORTS.popular[1]),
    featured: cards.filter((p) => p.featured), sale: cards.filter((p) => p.onSale),
    category: cards.filter((p) => inCategory.has(p.categoryId)), manual: s.productIds?.flatMap((id) => cards.filter((p) => p.id === id)) ?? [],
  };
  return (sources[s.source] ?? []).slice(0, s.limit);
}

function tile(t: Tile, i: number, className: string) {
  return (
    <Link key={t.id ?? i} href={href(t.link)} className={className}>
      <picture>
        {t.mobileImage && <source media="(max-width: 640px)" srcSet={t.mobileImage} />}
        <img src={t.image} alt={t.alt || t.title} className="w-full rounded-2xl object-cover" />
      </picture>
      {t.title && <p className="mt-2 text-lg font-bold">{t.title}</p>}
      {t.text && <p>{t.text}</p>}
      {t.cta && <span className="inline-block py-2 font-bold text-brand-2">{t.cta} →</span>}
    </Link>
  );
}

function body(s: Section, catalog: Catalog) {
  switch (s.type) {
    case 'hero': return <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto">{s.slides?.map((t, i) => tile(t, i, 'w-full shrink-0 snap-center'))}</div>;
    case 'banners': return <div className={`grid gap-3 ${s.columns > 1 ? 'sm:grid-cols-2' : ''} ${s.columns > 2 ? 'lg:grid-cols-3' : ''}`}>{s.items?.map((t, i) => tile(t, i, 'block'))}</div>;
    case 'categories': return <div className="flex flex-wrap gap-2">{catalog.categories.filter((c) => !c.parentId).map((c) => <Link key={c.id} href={`/category/${c.slug}`} className={chip}>{c.name}</Link>)}</div>;
    case 'brands': return <div className="flex flex-wrap gap-2">{catalog.brands.map((b) => <Link key={b.id} href={`/brand/${b.slug}`} className={chip}>{b.name}</Link>)}</div>;
    case 'products': return <ProductGrid items={picks(catalog, s)} />;
    case 'trust': return <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">{s.items?.map((t) => <li key={t.title} className="rounded-xl border border-line bg-white p-3"><b>{t.title}</b><p className="text-sm">{t.text}</p></li>)}</ul>;
    case 'richText': return <div className="space-y-3" dangerouslySetInnerHTML={{ __html: renderMarkdown(s.body) }} />;
    case 'newsletter': return <Newsletter />;
    default: return null;
  }
}

export function HomeSections({ sections, catalog }: { sections: Section[]; catalog: Catalog }) {
  return (
    <div className="grid gap-10">
      {sections.filter((s) => s.enabled && (s.type !== 'products' || picks(catalog, s).length)).map((s) => (
        <section key={s.id} className="min-w-0">
          {s.title && <h2 className="mb-3 text-xl font-bold">{s.title}</h2>}
          {body(s, catalog)}
        </section>
      ))}
    </div>
  );
}
