import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { planRestrict, planReviewModeration, planTicketReply, planUnrestrict } from '../../lib/db/legacy';
import { applyOps, type Op } from '../../lib/db/ops';
import type { Actor } from '../orders/run';

type Plan = { ok: boolean; error?: string; ops?: Op[]; followUp?: Op[] };
type Input = Record<string, string>;
const call = (planner: unknown, args: object) => (planner as (a: object) => Plan)(args);
const commit = (db: Firestore, build: (tx: Transaction) => Promise<Plan>) =>
  db.runTransaction(async (tx): Promise<string | null> => {
    const plan = await build(tx);
    if (!plan.ok) return `করা যায়নি (${plan.error})`;
    applyOps(db, tx, [...plan.ops!, ...(plan.followUp ?? [])]);
    return null;
  });
const load = async (db: Firestore, tx: Transaction, path: string) => {
  const data = (await tx.get(db.doc(path))).data();
  return data ? { ...data, id: path.split('/')[1]! } : null;
};

export const setRestriction = (db: Firestore, actor: Actor, input: Input) => commit(db, async (tx) => {
  const customer = await load(db, tx, `users/${input.id}`);
  return input.restrict === '1'
    ? call(planRestrict, { customer, reason: input.reason, actor })
    : call(planUnrestrict, { customer, actor });
});

/** Re-reads the approved reviews so the product rating is recounted correctly. */
export const moderateReview = (db: Firestore, actor: Actor, input: Input) => commit(db, async (tx) => {
  const review = (await load(db, tx, `reviews/${input.id}`)) as { id: string; productId?: string } | null;
  const product = review?.productId ? await load(db, tx, `products/${review.productId}`) : null;
  const approved = review?.productId
    ? (await tx.get(db.collection('reviews').where('productId', '==', review.productId).where('status', '==', 'approved').limit(500)))
      .docs.map((d) => ({ ...d.data(), id: d.id }))
    : [];
  return call(planReviewModeration, {
    review, to: input.to, note: input.note, actor, nowMs: Date.now(), approved, approvedCapped: approved.length >= 500,
    productRating: product, productExists: !!product, productName: (product as { name?: string } | null)?.name,
  });
});

export const replyTicket = (db: Firestore, actor: Actor, input: Input) => commit(db, async (tx) =>
  call(planTicketReply, { ticket: await load(db, tx, `supportTickets/${input.id}`), text: input.text, close: input.close === 'on', actor }));
