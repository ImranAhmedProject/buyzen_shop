import Link from 'next/link';
import { ActionForm } from '@/components/admin/ActionForm';
import { Check, Field, box } from '@/components/admin/Field';
import { savePageAction } from '@/features/content/actions';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';

export default async function PagesAdmin({ searchParams }: { searchParams: Promise<{ slug?: string }> }) {
  await requireStaff('content.write');
  const { slug } = await searchParams;
  const { docs } = await adminDb().collection('pages').get();
  const p = docs.find((d) => d.id === slug)?.data();
  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-bold">{p ? p.title : 'নতুন পেজ'}</h1>
      <ActionForm key={slug ?? 'new'} action={savePageAction}>
        <input type="hidden" name="isNew" value={p ? '0' : '1'} />
        <Field label="Slug (যেমন return-policy)" name="slug" required readOnly={!!p} defaultValue={p ? slug : ''} />
        <Field label="শিরোনাম" name="title" required defaultValue={p?.title ?? ''} />
        <label className="grid gap-1 text-sm">লেখা (Markdown)<textarea name="body" rows={12} defaultValue={p?.body ?? ''} className={box} /></label>
        <Field label="ক্রম (ছোট সংখ্যা আগে)" name="sort" type="number" defaultValue={p?.sort ?? 0} />
        <Field label="SEO title" name="seoTitle" maxLength={70} defaultValue={p?.seoTitle ?? ''} />
        <Field label="SEO description" name="seoDescription" maxLength={200} defaultValue={p?.seoDescription ?? ''} />
        <Check label="প্রকাশিত" name="visible" defaultChecked={p ? p.visible === true : true} />
        <Check label="Footer-এ দেখাবে" name="footer" defaultChecked={p?.footer === true} />
      </ActionForm>
      <ul className="mt-4">
        {docs.map((d) => <li key={d.id}><Link href={`?slug=${d.id}`} className="block border-b border-line py-3">{d.get('title')} · /{d.id}{!d.get('visible') && ' (লুকানো)'}</Link></li>)}
      </ul>
      <Link href="/admin/pages" className="inline-block py-3 text-brand-2 underline">নতুন পেজ</Link>
    </div>
  );
}
