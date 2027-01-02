import Link from 'next/link';
import { HomeSections } from '@/components/storefront/HomeSections';
import { brand } from '@/config/brand';
import { getSite } from '@/features/content/site';
import { getCatalog } from '@/features/products/catalog';
import { ProductGrid } from '@/features/products/Listing';
import { SORTS, type Card } from '@/features/products/model';

export const revalidate = 300;

export default async function HomePage() {
  const [catalog, site] = await Promise.all([getCatalog(), getSite()]);
  if (site.home) return <HomeSections sections={site.home} catalog={catalog} />;
  const { cards, categories } = catalog;
  const rails: [string, Card[]][] = [
    ['ফিচার্ড', cards.filter((p) => p.featured)],
    ['নতুন এসেছে', [...cards].sort(SORTS.new[1])],
    ['অফার', cards.filter((p) => p.onSale)],
    ['বেশি বিক্রি', cards.filter((p) => p.soldCount > 0).sort(SORTS.popular[1])],
  ];
  return (
    <div className="grid gap-10">
      <section className="rounded-2xl bg-brand-2 px-6 py-10 text-center text-white">
        <h1 className="text-3xl font-bold">{brand.name}</h1>
        <p className="mt-2">{brand.slogan}</p>
        <Link href="/shop" className="mt-5 inline-block rounded-lg bg-white px-6 py-3 font-bold text-ink">কেনাকাটা করুন</Link>
      </section>
      {categories.length > 0 && (
        <nav aria-label="ক্যাটাগরি" className="flex gap-2 overflow-x-auto">
          {categories.filter((c) => !c.parentId).map((c) => (
            <Link key={c.id} href={`/category/${c.slug}`} className="shrink-0 rounded-full border border-line bg-white px-4 py-3">{c.name}</Link>
          ))}
        </nav>
      )}
      {rails.filter(([, items]) => items.length).map(([title, items]) => (
        <section key={title}>
          <h2 className="mb-3 text-xl font-bold">{title}</h2>
          <ProductGrid items={items.slice(0, 8)} />
        </section>
      ))}
      {cards.length === 0 && <p className="text-center text-muted">এখনো কোনো পণ্য প্রকাশিত হয়নি।</p>}
    </div>
  );
}
