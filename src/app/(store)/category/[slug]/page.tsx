import { notFound } from 'next/navigation';
import { getCatalog } from '@/features/products/catalog';
import { Listing, type ListingParams } from '@/features/products/Listing';

type Props = { params: Promise<{ slug: string }>; searchParams: ListingParams };

export default async function Page({ params, searchParams }: Props) {
  const { slug } = await params;
  const catalog = await getCatalog();
  const term = catalog.categories.find((t) => t.slug === slug);
  if (!term) notFound();
  const ids = new Set(catalog.categories.filter((c) => c.id === term.id || c.parentId === term.id).map((c) => c.id));
  const cards = catalog.cards.filter((p) => ids.has(p.categoryId));
  return <Listing title={term.name} cards={cards} params={searchParams} />;
}
