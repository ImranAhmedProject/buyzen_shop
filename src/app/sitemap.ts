import type { MetadataRoute } from 'next';
import { siteUrl } from '@/config/brand';
import { getSite } from '@/features/content/site';
import { getCatalog } from '@/features/products/catalog';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { cards, categories } = await getCatalog();
  const paths = ['/', '/shop', ...(await getSite()).pages.map((p) => `/page/${p.slug}`), ...categories.map((c) => `/category/${c.slug}`), ...cards.map((p) => `/product/${p.slug}`)];
  return paths.map((path) => ({ url: siteUrl + path }));
}
