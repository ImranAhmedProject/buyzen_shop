/* eslint-disable @next/next/no-img-element -- product images come from any host */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AddToCart } from '@/features/cart/AddToCart';
import { getProduct } from '@/features/products/catalog';
import { taka } from '@/features/products/model';
import { renderMarkdown } from '@/lib/db/legacy';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return {};
  return {
    title: p.seoTitle || p.name,
    description: p.seoDescription || p.shortDescription,
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { images: p.image ? [p.image] : [] },
  };
}

export default async function ProductPage({ params }: Props) {
  const p = await getProduct((await params).slug);
  if (!p) notFound();
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.shortDescription,
    image: p.images.map((i) => i.url),
    offers: { '@type': 'Offer', priceCurrency: 'BDT', price: p.minPrice, availability: `https://schema.org/${p.inStock ? 'InStock' : 'OutOfStock'}` },
  };
  return (
    <article className="grid gap-6 md:grid-cols-2">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <div className="flex min-w-0 snap-x snap-mandatory gap-3 self-start overflow-x-auto">
        {p.images.map((i) => <img key={i.url} src={i.url} alt={i.alt || p.name} className="aspect-square w-full shrink-0 snap-center rounded-xl bg-white object-contain" />)}
      </div>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold">{p.name}</h1>
        {p.brandName && <p className="text-muted">{p.brandName}</p>}
        <p className="mt-2 text-2xl font-bold text-brand-2">
          {taka(p.minPrice)}{p.maxPrice > p.minPrice && ` – ${taka(p.maxPrice)}`}
          {p.onSale && p.regularMin > p.minPrice && <s className="ml-2 text-base font-normal text-muted">{taka(p.regularMin)}</s>}
        </p>
        <p className="mt-1">{p.inStock ? 'স্টকে আছে' : 'স্টক শেষ'}</p>
        <AddToCart productId={p.id} variants={p.variants} buyable={p.buyable} />
        {p.shortDescription && <p className="mt-3">{p.shortDescription}</p>}
        <ul className="mt-3 list-disc pl-5">{p.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
        {p.specs.length > 0 && (
          <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
            {p.specs.map((s) => <div key={s.label} className="contents"><dt className="text-muted">{s.label}</dt><dd>{s.value}</dd></div>)}
          </dl>
        )}
        <a href={`/account/review/${p.id}`} className="inline-block py-3 text-brand-2 underline">রিভিউ লিখুন</a>
        {/* renderMarkdown escapes all HTML and drops unsafe link schemes */}
        <div className="mt-4 space-y-3" dangerouslySetInnerHTML={{ __html: renderMarkdown(p.description) }} />
      </div>
      {p.reviews.length > 0 && (
        <section className="md:col-span-2">
          <h2 className="text-xl font-bold">রিভিউ</h2>
          {p.reviews.map((r) => <div key={r.id} className="border-b border-line py-3"><p className="font-bold">{r.name} · {r.rating}★ {r.title}</p><p>{r.text}</p></div>)}
        </section>
      )}
    </article>
  );
}
