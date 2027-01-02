import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { renderMarkdown } from '@/lib/db/legacy';
import { adminConfigured, adminDb } from '@/lib/firebase/admin';

type Props = { params: Promise<{ slug: string }> };
const load = cache(async (slug: string) => {
  if (!adminConfigured || !/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  const page = (await adminDb().doc(`pages/${slug}`).get()).data();
  return page?.visible === true ? page : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await load((await params).slug);
  return page ? { title: page.seoTitle || page.title, description: page.seoDescription || undefined } : {};
}

export default async function CmsPage({ params }: Props) {
  const page = await load((await params).slug);
  if (!page) notFound();
  return (
    <article className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">{page.title}</h1>
      <div className="mt-4 space-y-3" dangerouslySetInnerHTML={{ __html: renderMarkdown(page.body) }} />
    </article>
  );
}
