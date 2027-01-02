import 'server-only';
import { unstable_cache } from 'next/cache';
import type { QuerySnapshot } from 'firebase-admin/firestore';
import { effectivePrice, maxOrderQty } from '@/lib/db/legacy';
import { adminConfigured, adminDb } from '@/lib/firebase/admin';
import { toCard, toProduct, type Card } from './model';

export type Term = { id: string; name: string; slug: string; parentId: string | null; sort: number };

const byId = (snap: QuerySnapshot) => Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
const terms = (docs: ReturnType<typeof byId>): Term[] =>
  Object.entries(docs)
    .map(([id, d]) => ({ id, name: d.name, slug: d.slug, parentId: d.parentId ?? null, sort: d.sort ?? 0 }))
    .sort((a, b) => a.sort - b.sort);

async function taxonomy() {
  const visible = (name: string) => adminDb().collection(name).where('visible', '==', true).get();
  const [categories, brands] = await Promise.all([visible('categories'), visible('brands')]);
  return { categories: byId(categories), brands: byId(brands) };
}

// Cached for 5 minutes so visitor traffic does not multiply Firestore reads.
const loadCatalog = unstable_cache(async () => {
  const [products, inventory, tax] = await Promise.all([
    adminDb().collection('products').where('status', '==', 'published').get(),
    adminDb().collection('inventory').get(),
    taxonomy(),
  ]);
  const stock = byId(inventory);
  return {
    cards: products.docs.map((d) => toCard(toProduct(d.id, d.data(), stock, tax))),
    categories: terms(tax.categories),
    brands: terms(tax.brands),
  };
}, ['catalog'], { revalidate: 300, tags: ['catalog'] });

export const getCatalog = async () =>
  adminConfigured ? loadCatalog() : { cards: [] as Card[], categories: [] as Term[], brands: [] as Term[] };

const loadProduct = unstable_cache(async (slug: string) => {
  const products = adminDb().collection('products');
  let doc: FirebaseFirestore.DocumentSnapshot | undefined =
    (await products.where('slug', '==', slug).where('status', '==', 'published').limit(1).get()).docs[0];
  doc ??= await products.doc(slug).get();
  const data = doc.data();
  if (data?.status !== 'published') return null;
  const [reviews, inventory, tax] = await Promise.all([
    adminDb().collection('reviews').where('productId', '==', doc.id).where('status', '==', 'approved').limit(20).get(),
    adminDb().collection('inventory').where('productId', '==', doc.id).get(), taxonomy(),
  ]);
  const p = toProduct(doc.id, data, byId(inventory), tax);
  return {
    ...toCard(p),
    reviews: reviews.docs.map((r) => ({ id: r.id, name: String(r.get('userName') ?? ''), rating: Number(r.get('rating')), title: String(r.get('title') ?? ''), text: String(r.get('text') ?? '') })),
    images: p.images.map((i) => ({ url: i.url, alt: i.alt ?? '' })),
    shortDescription: p.shortDescription, description: p.description, highlights: p.highlights, specs: p.specs,
    buyable: p.units.some((u) => !u.variantId && maxOrderQty(u.inv) > 0),
    variants: p.units.flatMap((u) => u.variantId && u.inv
      ? [{ id: u.variantId, label: u.label, price: effectivePrice(u.inv) as number, available: maxOrderQty(u.inv) > 0 }] : []), seoTitle: p.seoTitle, seoDescription: p.seoDescription,
  };
}, ['product'], { revalidate: 300, tags: ['catalog'] });

export const getProduct = async (slug: string) => (adminConfigured ? loadProduct(slug) : null);
