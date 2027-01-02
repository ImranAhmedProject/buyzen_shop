import 'server-only';
import { unstable_cache } from 'next/cache';
import { normalizeHome } from '@/lib/db/legacy';
import { adminConfigured, adminDb } from '@/lib/firebase/admin';

export type Section = {
  id: string; type: string; enabled: boolean; title: string; source: string; categoryId: string; productIds: string[]; limit: number; columns: number; body: string;
  slides?: Tile[]; items?: Tile[];
};
export type Tile = { id?: string; image?: string; mobileImage?: string; title: string; text?: string; cta?: string; link?: string; alt?: string };
type Settings = {
  tagline?: string; contact?: Record<string, string>; social?: Record<string, string>;
  announcement?: { enabled?: boolean; text?: string; link?: string }; payments?: Record<string, { enabled?: boolean }>;
};

const load = unstable_cache(async () => {
  const db = adminDb();
  const [settings, pages, home] = await Promise.all([
    db.doc('settings/public').get(), db.collection('pages').where('visible', '==', true).get(), db.doc('content/home').get(),
  ]);
  const normalized = home.exists ? (normalizeHome(home.data()) as unknown as Section[] | { sections: Section[] }) : null;
  return {
    settings: (settings.data() ?? {}) as Settings,
    pages: pages.docs.map((d) => ({ slug: d.id, title: String(d.get('title')), footer: d.get('footer') === true, sort: Number(d.get('sort') ?? 0) }))
      .sort((a, b) => a.sort - b.sort),
    home: normalized && (Array.isArray(normalized) ? normalized : normalized.sections),
  };
}, ['site'], { revalidate: 300, tags: ['catalog'] });

export const getSite = async (): Promise<Awaited<ReturnType<typeof load>>> =>
  adminConfigured ? load() : { settings: {}, pages: [], home: null };
