import Link from 'next/link';
import { ActionForm } from '@/components/admin/ActionForm';
import { saveTermAction } from '@/features/taxonomy/actions';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';

const box = 'min-h-11 w-full rounded-lg border border-line bg-white px-3';
type Term = { id: string; name?: string; slug?: string; parentId?: string | null; description?: string; image?: string; logo?: string; visible?: boolean; sort?: number };

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ kind?: string; id?: string; done?: string }> }) {
  const { kind: asked, id, done } = await searchParams;
  const kind = asked === 'brand' ? 'brand' : 'category';
  await requireStaff(kind === 'category' ? 'categories.write' : 'brands.write');
  const { docs } = await adminDb().collection(kind === 'category' ? 'categories' : 'brands').get();
  const items = docs.map((d): Term => ({ ...(d.data() as Omit<Term, 'id'>), id: d.id }))
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || (a.name ?? '').localeCompare(b.name ?? '', 'bn'));
  const current = items.find((i) => i.id === id);
  return (
    <div className="max-w-xl">
      <nav className="flex gap-4 font-bold">
        <Link href="?kind=category" className="py-3">ক্যাটাগরি</Link>
        <Link href="?kind=brand" className="py-3">ব্র্যান্ড</Link>
      </nav>
      <h1 className="text-xl font-bold">{current ? current.name : kind === 'category' ? 'নতুন ক্যাটাগরি' : 'নতুন ব্র্যান্ড'}</h1>
      {done && <p role="status" className="text-brand-2">সেভ হয়েছে।</p>}
      <ActionForm key={`${kind}-${current?.id ?? 'new'}`} action={saveTermAction}>
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={current?.id ?? ''} />
        <input name="name" required defaultValue={current?.name} aria-label="নাম" placeholder="নাম" className={box} />
        <input name="slug" defaultValue={current?.slug} aria-label="Slug" placeholder="Slug (খালি রাখলে নিজে তৈরি হবে)" className={box} />
        {kind === 'category' && (
          <select name="parentId" defaultValue={current?.parentId ?? ''} aria-label="মূল ক্যাটাগরি" className={box}>
            <option value="">মূল ক্যাটাগরি</option>
            {items.filter((i) => !i.parentId && i.id !== current?.id).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        )}
        <input name="description" defaultValue={current?.description} aria-label="বিবরণ" placeholder="বিবরণ" className={box} />
        <input name="image" defaultValue={current?.image || current?.logo} aria-label="ছবির URL" placeholder="ছবির URL" className={box} />
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="visible" defaultChecked={current?.visible !== false} />স্টোরে দেখাবে</label>
      </ActionForm>
      <ul className="mt-4 grid gap-1">
        {items.map((i) => (
          <li key={i.id}>
            <Link href={`?kind=${kind}&id=${i.id}`} className="block border-b border-line py-3">{i.parentId ? '— ' : ''}{i.name}{i.visible === false && ' (লুকানো)'}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
