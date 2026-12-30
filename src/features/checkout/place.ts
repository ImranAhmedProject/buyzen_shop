import type { Firestore } from 'firebase-admin/firestore';
import { resolve } from '../../lib/db/ops';
import {
  OrderBuildError, assetUrl, buildOrder, lineKey, normalizeCouponCode, toMillis, toOrderInput, validateForm, zoneForDistrict,
} from '../../lib/db/legacy';

export type CheckoutInput = {
  items: { p: string; v: string | null; q: number }[]; form: Record<string, string>;
  coupon: string; orderNumber: string; expectTotal: number | null;
};
export type Totals = { subtotal: number; discount: number; shipping: number; total: number };
export type CheckoutResult = { ok: true; placed: boolean; orderNumber: string; totals: Totals } | { ok: false; message: string };
type Settings = { payments?: Record<string, { enabled?: boolean; number?: string; accountType?: string; note?: string }> };

export const enabledMethods = (settings?: Settings) =>
  ['cod', 'bkash', 'nagad'].filter((m) => settings?.payments?.[m]?.enabled ?? m === 'cod');

const messages: Record<string, string> = {
  name: 'নাম লিখুন।', phone: 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন।', email: 'ইমেইল ঠিক নেই।', district: 'জেলা বাছুন।',
  line1: 'পূর্ণ ঠিকানা লিখুন।', method: 'পেমেন্ট পদ্ধতি বাছুন।', trx: 'সঠিক ট্রানজ্যাকশন আইডি দিন।',
  sender: 'যে নম্বর থেকে টাকা পাঠিয়েছেন তা দিন।', zone: 'এই জেলায় এখনো ডেলিভারি নেই।',
  unavailable: 'কার্টের একটি পণ্য আর পাওয়া যাচ্ছে না।', stock: 'পর্যাপ্ত স্টক নেই।', coupon: 'কুপনটি ব্যবহার করা যাচ্ছে না।',
  max_per_order: 'একটি পণ্যের সর্বোচ্চ পরিমাণ ছাড়িয়ে গেছে।', too_many_lines: 'এক অর্ডারে সর্বোচ্চ ৫ ধরনের পণ্য নেওয়া যায়।',
  restricted: 'এই অ্যাকাউন্ট থেকে এখন অর্ডার করা যাচ্ছে না।', cooldown: 'কয়েক সেকেন্ড পরে আবার চেষ্টা করুন।',
  changed: 'দাম বা চার্জ বদলেছে। মোট আবার দেখুন।', trx_used: 'এই ট্রানজ্যাকশন আইডি আগে ব্যবহার হয়েছে।',
};
class Refused extends Error {}

/** expectTotal === null previews the totals; otherwise the order is written atomically. */
export async function placeOrder(db: Firestore, uid: string, input: CheckoutInput, nowMs = Date.now()): Promise<CheckoutResult> {
  const { orderNumber } = input;
  const preview = input.expectTotal === null;
  try {
    return await db.runTransaction(async (tx): Promise<CheckoutResult> => {
      const read = async (path: string) => (await tx.get(db.doc(path))).data();
      const existing = await read(`orders/${orderNumber}`);
      if (existing) {
        if (existing.userId !== uid) throw new Refused('changed');
        return { ok: true, placed: true, orderNumber, totals: existing.totals }; // double click or retry
      }
      const [user, settings] = await Promise.all([read(`users/${uid}`), read('settings/public')]);
      if (!user || user.restricted) throw new Refused('restricted');
      if (user.lastOrderAt && toMillis(user.lastOrderAt) + 15000 > nowMs) throw new Refused('cooldown');

      const errors = Object.entries(validateForm(input.form, { methods: enabledMethods(settings) }) as Record<string, string>)
        .filter(([field]) => !preview || !['method', 'trxId', 'senderNumber'].includes(field));
      if (errors[0]) throw new Refused(errors[0][1]);
      const details = toOrderInput(input.form, { email: user.email });

      const lines = await Promise.all(input.items.map(async ({ p, v, q }) => {
        const key = lineKey(p, v);
        const [product, inv] = await Promise.all([read(`products/${p}`), read(`inventory/${key}`)]);
        const variant = product?.variants?.find((x: { id: string }) => x.id === v);
        if (product?.status !== 'published' || !inv || (product.type === 'variable' ? !variant : v)) throw new Refused('unavailable');
        return {
          key, inv, qty: q, name: product.name, image: assetUrl(product.images?.[0]?.url), sku: variant?.sku ?? product.sku ?? '',
          variantLabel: Object.values(variant?.optionValues ?? {}).join(' / '),
        };
      }));
      const zones = (await tx.get(db.collection('shippingZones'))).docs.map((d) => ({ ...d.data(), id: d.id }));
      const code: string = input.coupon ? normalizeCouponCode(input.coupon) : '';
      if (code.includes('/')) throw new Refused('coupon');
      const coupon = code ? await read(`coupons/${code}`) : undefined;
      if (code && !coupon) throw new Refused('coupon');
      const usage = code ? await read(`couponUsage/${code}__${uid}`) : undefined;

      const built = buildOrder({
        uid, orderNumber, nowMs, customer: details.customer, address: details.address,
        zone: zoneForDistrict(zones, details.address.district), lines,
        coupon: coupon ? { ...coupon, code } : null, couponUsageCount: usage ? usage.count : null,
        payment: preview ? { method: 'cod' } : details.payment, note: details.note,
      }) as unknown as { totals: Totals; order: { payment: { trxId: string } }; ops: { op: string; path: string; data: object }[] };

      if (preview) return { ok: true, placed: false, orderNumber, totals: built.totals };
      if (built.totals.total !== input.expectTotal) throw new Refused('changed');
      const { trxId } = built.order.payment;
      if (trxId && (await read(`paymentTrx/${trxId}`))) throw new Refused('trx_used');

      for (const { op, path, data } of built.ops) {
        const ref = db.doc(path);
        const value = resolve(data) as Record<string, unknown>;
        if (op === 'update') tx.update(ref, value);
        else if (/^(orders|paymentTrx)\//.test(path)) tx.create(ref, value);
        else tx.set(ref, value);
      }
      return { ok: true, placed: true, orderNumber, totals: built.totals };
    });
  } catch (error) {
    const code = error instanceof Refused ? error.message : error instanceof OrderBuildError ? String((error as { code?: string }).code) : '';
    if (!code) throw error;
    return { ok: false, message: messages[code] ?? 'তথ্য যাচাই করে আবার চেষ্টা করুন।' };
  }
}
