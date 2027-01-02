import type { Firestore } from 'firebase-admin/firestore';
import {
  buildReviewDoc, findVerifiedLine, makeOrderNumber, normalizeOrder, normalizePhone, planCustomerCancel, validateReview,
} from '../../lib/db/legacy';
import { applyOps, resolve, type Op } from '../../lib/db/ops';

type Input = Record<string, string>;
const TS = { $op: 'ts' };
const clip = (v: string | undefined, n: number) => (v ?? '').trim().slice(0, n);

export const cancelOrder = (db: Firestore, uid: string, input: Input) =>
  db.runTransaction(async (tx): Promise<string | null> => {
    const data = (await tx.get(db.doc(`orders/${input.id}`))).data();
    if (!data || data.userId !== uid) return 'অর্ডার পাওয়া যায়নি।';
    const order = normalizeOrder(input.id!, data);
    const keys = (order.items as { key: string }[]).map((i) => i.key);
    const invByKey = Object.fromEntries(await Promise.all(keys.map(async (k) => [k, (await tx.get(db.doc(`inventory/${k}`))).data()])));
    const plan = planCustomerCancel({ order, uid, reason: input.reason, invByKey }) as { ok: boolean; ops?: Op[] };
    if (!plan.ok) return 'এই অর্ডার আর অনলাইনে বাতিল করা যাবে না। সাপোর্টে যোগাযোগ করুন।';
    applyOps(db, tx, plan.ops!);
    return null;
  });

/** One review per customer and product; "verified" comes from the customer's real orders. */
export async function submitReview(db: Firestore, uid: string, input: Input) {
  if (Object.keys(validateReview(input)).length) return 'রেটিং, শিরোনাম ও মতামত ঠিকভাবে লিখুন।';
  const orders = (await db.collection('orders').where('userId', '==', uid).limit(200).get()).docs.map((d) => normalizeOrder(d.id, d.data()));
  const line = findVerifiedLine(orders, input.id!) as { orderNumber: string; lineKey: string } | null;
  return db.runTransaction(async (tx): Promise<string | null> => {
    const ref = db.doc(`reviews/${input.id}__${uid}`);
    const [product, user, existing] = await Promise.all([tx.get(db.doc(`products/${input.id}`)), tx.get(db.doc(`users/${uid}`)), tx.get(ref)]);
    if (product.data()?.status !== 'published') return 'পণ্যটি পাওয়া যায়নি।';
    if (existing.data()) return 'এই পণ্যে আপনি আগেই রিভিউ দিয়েছেন।';
    const review = buildReviewDoc({
      productId: input.id!, uid, userName: user.data()?.displayName, rating: input.rating!, title: input.title!, text: input.text!,
      verified: !!line, orderNumber: line?.orderNumber ?? '', lineKey: line?.lineKey ?? '',
    } as unknown as Parameters<typeof buildReviewDoc>[0]);
    tx.create(ref, resolve(review) as Record<string, unknown>);
    return null;
  });
}

/** Creates a ticket, or adds a reply to the customer's own ticket. */
export const saveTicket = (db: Firestore, uid: string, input: Input) =>
  db.runTransaction(async (tx): Promise<string | null> => {
    const user = (await tx.get(db.doc(`users/${uid}`))).data();
    const message = clip(input.message, 2000);
    if (message.length < 5) return 'বার্তা লিখুন (কমপক্ষে ৫ অক্ষর)।';
    if (input.id) {
      const ref = db.doc(`supportTickets/${input.id}`);
      if ((await tx.get(ref)).data()?.userId !== uid) return 'টিকেট পাওয়া যায়নি।';
      tx.create(ref.collection('messages').doc(), resolve({ authorType: 'customer', authorUid: uid, text: message, createdAt: TS }) as Record<string, unknown>);
      tx.update(ref, resolve({ status: 'open', lastAuthor: 'customer', updatedAt: TS }) as Record<string, unknown>);
      return null;
    }
    const subject = clip(input.subject, 120);
    if (subject.length < 3) return 'বিষয় লিখুন (কমপক্ষে ৩ অক্ষর)।';
    tx.create(db.doc(`supportTickets/${makeOrderNumber('TK')}`), resolve({
      userId: uid, name: clip(user?.displayName || user?.email, 80), email: clip(user?.email, 120), phone: normalizePhone(user?.phone) || '',
      subject, message, orderNumber: clip(input.orderNumber, 40), status: 'open', priority: 'normal', lastAuthor: 'customer', createdAt: TS, updatedAt: TS,
    }) as Record<string, unknown>);
    return null;
  });

export async function saveProfile(db: Firestore, uid: string, input: Input) {
  const displayName = clip(input.displayName, 80);
  const phone = input.phone?.trim() ? normalizePhone(input.phone) : '';
  if (displayName.length < 2) return 'নাম লিখুন।';
  if (phone === null || phone === undefined) return 'সঠিক মোবাইল নম্বর দিন।';
  if (input.phone?.trim() && !phone) return 'সঠিক মোবাইল নম্বর দিন।';
  await db.doc(`users/${uid}`).update(resolve({ displayName, phone, updatedAt: TS }) as Record<string, unknown>);
  return null;
}
