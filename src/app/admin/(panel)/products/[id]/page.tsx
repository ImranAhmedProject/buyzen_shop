import { notFound } from 'next/navigation';
import { ActionForm } from '@/components/admin/ActionForm';
import { ImageManager } from '@/features/media/ImageManager';
import { cloudinaryConfig } from '@/features/media/cloudinary';
import { saveProductAction } from '@/features/products/actions';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';
import { can } from '@/lib/permissions';

const box = 'min-h-11 w-full rounded-lg border border-line bg-white px-3';
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> };

export default async function ProductEditPage({ params, searchParams }: Props) {
  const { staff } = await requireStaff('products.write');
  const { id: param } = await params;
  const isNew = param === 'new';
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(param)) notFound();
  const db = adminDb();
  const id = isNew ? db.collection('products').doc().id : param;
  const canCost = can(staff, 'costs.read');
  const [doc, inv, cost, categories, brands] = await Promise.all([
    db.doc(`products/${id}`).get(), db.doc(`inventory/${id}`).get(), canCost ? db.doc(`productPrivate/${id}`).get() : null,
    db.collection('categories').get(), db.collection('brands').get(),
  ]);
  const p = doc.data();
  if (!isNew && !p) notFound();
  if (p?.type === 'variable') return <p>ভ্যারিয়েন্ট পণ্য আপাতত পুরোনো অ্যাডমিনে সম্পাদনা করুন।</p>;

  const field = (name: string, label: string, value: unknown, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="grid gap-1 text-sm">{label}<input name={name} defaultValue={String(value ?? '')} className={box} {...extra} /></label>
  );
  const area = (name: string, label: string, value: unknown, rows = 3) => (
    <label className="grid gap-1 text-sm">{label}<textarea name={name} rows={rows} defaultValue={String(value ?? '')} className={box} /></label>
  );
  const pick = (name: string, label: string, value: unknown, options: [string, string][]) => (
    <label className="grid gap-1 text-sm">{label}
      <select name={name} defaultValue={String(value ?? '')} className={box}>{options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select>
    </label>
  );
  const terms = (snap: typeof categories): [string, string][] => [['', 'বাছাই করা হয়নি'], ...snap.docs.map((d): [string, string] => [d.id, d.get('name')])];
  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-bold">{isNew ? 'নতুন পণ্য' : p?.name}</h1>
      {(await searchParams).done && <p role="status" className="text-brand-2">সেভ হয়েছে।</p>}
      <ActionForm action={saveProductAction}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="mode" value={isNew ? 'create' : 'update'} />
        {field('name', 'নাম', p?.name, { required: true })}
        {field('slug', 'Slug (ইংরেজি, যেমন red-shirt)', p?.slug)}
        {pick('status', 'স্ট্যাটাস', p?.status ?? 'draft', [['draft', 'Draft'], ['published', 'Published'], ['archived', 'Archived']])}
        {pick('categoryId', 'ক্যাটাগরি', p?.categoryId, terms(categories))}
        {pick('brandId', 'ব্র্যান্ড', p?.brandId, terms(brands))}
        {field('sku', 'SKU', p?.sku)}
        {field('price', 'দাম (৳)', inv.data()?.price ?? p?.price, { type: 'number', min: 1, required: true })}
        {field('salePrice', 'অফার দাম', inv.data()?.salePrice ?? p?.salePrice, { type: 'number', min: 0 })}
        {canCost && field('costPrice', 'ক্রয়মূল্য (গোপন)', cost?.data()?.costPrice, { type: 'number', min: 0 })}
        {isNew
          ? can(staff, 'inventory.adjust') && field('stock', 'শুরুর স্টক', 0, { type: 'number', min: 0 })
          : <p className="text-sm text-muted">স্টক: {inv.data()?.stock ?? 0} (স্টক বদল আপাতত পুরোনো অ্যাডমিনের ইনভেন্টরিতে করুন)</p>}
        {field('maxPerOrder', 'প্রতি অর্ডারে সর্বোচ্চ', inv.data()?.maxPerOrder ?? 10, { type: 'number', min: 1 })}
        <ImageManager key={id} initial={p?.images ?? []} canUpload={!!cloudinaryConfig()} />
        {field('shortDescription', 'সংক্ষিপ্ত বিবরণ', p?.shortDescription)}
        {area('description', 'বিস্তারিত বিবরণ (Markdown)', p?.description, 6)}
        {area('highlights', 'হাইলাইট (প্রতি লাইনে একটি)', (p?.highlights ?? []).join('\n'))}
        {field('tags', 'ট্যাগ (কমা দিয়ে)', (p?.tags ?? []).join(', '))}
        {field('seoTitle', 'SEO title', p?.seoTitle)}
        {field('seoDescription', 'SEO description', p?.seoDescription)}
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="featured" defaultChecked={p?.featured === true} />ফিচার্ড</label>
      </ActionForm>
    </div>
  );
}
