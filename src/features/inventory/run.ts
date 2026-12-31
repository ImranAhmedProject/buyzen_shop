import type { Firestore } from 'firebase-admin/firestore';
import { planStockChange } from '../../lib/db/legacy';
import { applyOps, type Op } from '../../lib/db/ops';
import type { Actor } from '../orders/run';

/** `action` is "mode:reason", e.g. "add:restock". Stock is re-read inside the transaction. */
export function changeStock(db: Firestore, actor: Actor, input: { key: string; action: string; qty: string; note: string }, nowMs = Date.now()) {
  const [mode, reason] = input.action.split(':');
  return db.runTransaction(async (tx): Promise<string | null> => {
    const inv = (await tx.get(db.doc(`inventory/${input.key}`))).data();
    const plan = planStockChange({ key: input.key, inv, mode: mode!, qty: input.qty, reason: reason!, note: input.note, actor, nowMs }) as { ok: boolean; error?: string; ops?: Op[] };
    if (!plan.ok) return `করা যায়নি (${plan.error})`;
    applyOps(db, tx, plan.ops!);
    return null;
  });
}
