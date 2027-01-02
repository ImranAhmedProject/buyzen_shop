import type { Firestore } from 'firebase-admin/firestore';
import { planStaffSave } from '../../lib/db/legacy';
import { applyOps, type Op } from '../../lib/db/ops';
import type { Actor } from '../orders/run';

/** The planner blocks self-changes and removing the last active Super Admin. */
export function saveStaff(db: Firestore, actor: Actor, input: Record<string, string>) {
  return db.runTransaction(async (tx): Promise<string | null> => {
    const staff = (await tx.get(db.collection('staff'))).docs.map((d): Record<string, unknown> => ({ ...d.data(), id: d.id }));
    const { uid, email, name, role } = input;
    const plan = planStaffSave({
      creating: input.creating === '1', uid, staff, actor, current: staff.find((s) => s.id === uid) ?? null,
      form: { uid, email, name, role, active: input.active === 'on' },
    } as unknown as Parameters<typeof planStaffSave>[0]) as { ok: boolean; error?: string; ops?: Op[] };
    if (!plan.ok) return `সেভ হয়নি (${plan.error})`;
    applyOps(db, tx, plan.ops!);
    return null;
  });
}
