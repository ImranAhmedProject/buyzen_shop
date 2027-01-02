import type { Firestore } from 'firebase-admin/firestore';
import { SKU_RE, cleanProductForm, planProductSave, skuKey, toMillis } from '../../lib/db/legacy';
import { applyOps, type Op } from '../../lib/db/ops';
import { ROLE_PERMISSIONS, type Permission, type Role } from '../../lib/permissions/roles';
import { describeImage } from '../media/cloudinary';
import type { Actor } from '../orders/run';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const allows = (role: string, p: Permission) => role === 'super_admin' || !!ROLE_PERMISSIONS[role as Role]?.includes(p);
const lines = (s = '') => s.split('\n').map((x) => x.trim()).filter(Boolean);
const num = (s?: string) => (s ? Number(s) : '');
const msOf = (v: unknown) => (v ? toMillis(v) : '');

/** Simple products only. Fields this form does not edit (specs, icon, sale dates, stock) are carried over. */
export function saveSimpleProduct(db: Firestore, actor: Actor, id: string, mode: 'create' | 'update', input: Record<string, string>, nowMs = Date.now()) {
  return db.runTransaction(async (tx): Promise<string | null> => {
    const read = async (path: string): Promise<Doc | undefined> => (await tx.get(db.doc(path))).data();
    const product = await read(`products/${id}`);
    if (mode === 'create' && product) return 'এই পণ্য আগেই সেভ হয়েছে।';
    if (mode === 'update' && !product) return 'পণ্য পাওয়া যায়নি।';
    if (product?.type === 'variable') return 'ভ্যারিয়েন্ট পণ্য পুরোনো অ্যাডমিনে সম্পাদনা করুন।';
    const inv = product && (await read(`inventory/${id}`));
    const canCost = allows(actor.role, 'costs.read');
    const cost = product && canCost ? await read(`productPrivate/${id}`) : undefined;
    let sent: Doc[] = [];
    try { const parsed = JSON.parse(input.images || '[]'); if (Array.isArray(parsed)) sent = parsed; } catch { return 'ছবির তালিকা ঠিক নেই।'; }
    const images = sent.flatMap((image: Doc) => {
      const url = String(image?.url ?? '');
      const kept = (product?.images ?? []).find((i: Doc) => i.url === url);
      if (!kept && !url.startsWith('https://')) return [];
      return [{ ...(kept ?? { ...describeImage(url), w: Number(image.w) || undefined, h: Number(image.h) || undefined }), alt: String(image.alt ?? '').slice(0, 150) }];
    });
    const raw = {
      ...product, name: input.name, slug: input.slug || product?.slug, status: input.status, type: 'simple',
      categoryId: input.categoryId, brandId: input.brandId, sku: input.sku, price: num(input.price), salePrice: num(input.salePrice),
      saleStart: msOf(inv?.saleStart ?? product?.saleStart), saleEnd: msOf(inv?.saleEnd ?? product?.saleEnd),
      track: inv ? inv.track === true : true, allowBackorder: inv?.allowBackorder === true,
      maxPerOrder: num(input.maxPerOrder) || 10, lowStockThreshold: inv?.lowStockThreshold ?? '',
      stock: product ? (inv?.stock ?? 0) : allows(actor.role, 'inventory.adjust') ? num(input.stock) : 0,
      shortDescription: input.shortDescription, description: input.description, highlights: lines(input.highlights),
      tags: (input.tags ?? '').split(',').map((t) => t.trim()).filter(Boolean), images,
      featured: input.featured === 'on', seoTitle: input.seoTitle, seoDescription: input.seoDescription,
      cost: canCost ? { ...cost, costPrice: num(input.costPrice) } : undefined,
    };
    const f = cleanProductForm(raw) as { slug: string; sku: string; categoryId: string; brandId: string };
    const sku = SKU_RE.test(f.sku) ? skuKey(f.sku) : '';
    const [slugDoc, skuDoc, category, brand] = await Promise.all([
      f.slug ? read(`slugIndex/${f.slug}`) : undefined, sku ? read(`skuIndex/${sku}`) : undefined,
      f.categoryId ? read(`categories/${f.categoryId}`) : undefined, f.brandId ? read(`brands/${f.brandId}`) : undefined,
    ]);
    const plan = planProductSave({
      mode, id, form: raw, actor, nowMs,
      existing: product ? { product, inv: inv ? { [id]: inv } : {} } : null,
      unique: { slugOwner: slugDoc?.productId ?? null, skuOwners: skuDoc ? { [sku]: skuDoc } : {} },
      names: { category: category?.name, brand: brand?.name },
    } as unknown as Parameters<typeof planProductSave>[0]) as { ok: boolean; pre?: Op[]; core?: Op[]; error?: string; errors?: Record<string, string> };
    if (!plan.ok) {
      const fields = Object.entries(plan.errors ?? {}).map(([k, v]) => `${k} (${v})`).join(', ');
      return `সেভ হয়নি: ${fields || plan.error}`;
    }
    applyOps(db, tx, [...plan.pre!, ...plan.core!]);
    return null;
  });
}
