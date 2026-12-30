import type { Firestore } from 'firebase-admin/firestore';
import { normalizeOrder, planPaymentAction, planStatusChange } from '../../lib/db/legacy';
import { applyOps, type Op } from '../../lib/db/ops';

export type Actor = { uid: string; role: string; email: string };
export type OrderInput = {
  id: string; kind: 'status' | 'verify' | 'reject' | 'cod_paid'; to?: string; note?: string; amount?: number;
  restock?: string; markCodPaid?: string; restoreCoupon?: string;
};

/** Re-reads order and stock in one transaction; the tested planner decides what may change and writes the audit log. */
export function runOrderAction(db: Firestore, actor: Actor, input: OrderInput, nowMs = Date.now()): Promise<string | null> {
  return db.runTransaction(async (tx) => {
    const data = (await tx.get(db.doc(`orders/${input.id}`))).data();
    if (!data) return 'অর্ডার পাওয়া যায়নি।';
    const order = normalizeOrder(input.id, data);
    let plan: unknown;
    if (input.kind === 'status') {
      const lines = order.items as { key: string }[];
      const invByKey = Object.fromEntries(await Promise.all(
        lines.map(async (line) => [line.key, (await tx.get(db.doc(`inventory/${line.key}`))).data()]),
      ));
      const returnDocExists = order.status === 'return_requested' && (await tx.get(db.doc(`returns/${input.id}`))).exists;
      plan = planStatusChange({
        order, to: input.to ?? '', actor, nowMs, invByKey,
        options: { note: input.note, restock: !!input.restock, markCodPaid: !!input.markCodPaid, restoreCoupon: !!input.restoreCoupon, returnDocExists } as object,
      });
    } else {
      plan = planPaymentAction({ order, action: input.kind, actor, nowMs, receivedAmount: input.amount, note: input.note });
    }
    const result = plan as { ok: boolean; message?: string; ops?: Op[] };
    if (!result.ok) return result.message ?? 'করা যায়নি।';
    applyOps(db, tx, result.ops!);
    return null;
  });
}
