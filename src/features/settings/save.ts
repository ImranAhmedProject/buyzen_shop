import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { normalizeCouponCode, planCouponSave, planSettingsSave, planZoneSave, settingsToForm } from '../../lib/db/legacy';
import { applyOps, type Op } from '../../lib/db/ops';
import type { Actor } from '../orders/run';

type Plan = { ok: boolean; error?: string; errors?: Record<string, string>; ops?: Op[] };
type Input = Record<string, string>;
const call = (planner: unknown, args: object) => (planner as (a: object) => Plan)(args);

function commit(db: Firestore, build: (tx: Transaction) => Promise<Plan>) {
  return db.runTransaction(async (tx): Promise<string | null> => {
    const plan = await build(tx);
    if (!plan.ok) return `সেভ হয়নি: ${Object.entries(plan.errors ?? {}).map(([k, v]) => `${k} (${v})`).join(', ') || plan.error}`;
    applyOps(db, tx, plan.ops!);
    return null;
  });
}
const dhaka = (local?: string) => (local ? Date.parse(`${local}+06:00`) : '');

/** Targeting fields this form does not edit (products, categories, customers) are carried over. */
export const saveCoupon = (db: Firestore, actor: Actor, input: Input, nowMs = Date.now()) => commit(db, async (tx) => {
  const code: string = normalizeCouponCode(input.code);
  if (!/^[A-Z0-9_-]{1,40}$/i.test(code)) return { ok: false, errors: { code: 'invalid' } };
  const current = (await tx.get(db.doc(`coupons/${code}`))).data();
  return call(planCouponSave, {
    creating: input.creating === '1', actor, nowMs, current: current ? { ...current, code } : null,
    form: {
      appliesTo: current?.appliesTo ?? 'all', productIds: current?.productIds ?? [], categoryIds: current?.categoryIds ?? [],
      customerIds: current?.customerIds ?? [], excludeSaleItems: current?.excludeSaleItems === true,
      code, type: input.type, value: input.value, maxDiscount: input.maxDiscount, minOrder: input.minOrder,
      startsAt: dhaka(input.startsAt), endsAt: dhaka(input.endsAt), usageLimit: input.usageLimit,
      perCustomerLimit: input.perCustomerLimit, description: input.description, active: input.active === 'on',
    },
  });
});

export const saveZone = (db: Firestore, actor: Actor, input: Input, districts: string[]) => commit(db, async (tx) => {
  const zones = (await tx.get(db.collection('shippingZones'))).docs.map((d) => ({ ...d.data(), id: d.id }));
  return call(planZoneSave, { creating: !input.id, id: input.id || null, zones, actor, form: { ...input, districts, active: input.active === 'on' } });
});

export const savePayments = (db: Firestore, actor: Actor, input: Input, nowMs = Date.now()) => commit(db, async (tx) => {
  const [pub, priv] = await Promise.all([tx.get(db.doc('settings/public')), tx.get(db.doc('settings/private'))]);
  const current = { pub: pub.data(), priv: priv.data() };
  const payments = Object.fromEntries(['bkash', 'nagad'].flatMap((w) => [
    [`pay_${w}_enabled`, input[`pay_${w}_enabled`] === 'on'], [`pay_${w}_number`, input[`pay_${w}_number`]],
    [`pay_${w}_type`, input[`pay_${w}_type`]], [`pay_${w}_note`, input[`pay_${w}_note`]],
  ]));
  const form = { ...(settingsToForm(current.pub ?? {}, current.priv ?? {}) as object), ...payments, pay_cod_enabled: input.pay_cod_enabled === 'on' };
  return call(planSettingsSave, { form, current, actor, nowMs });
});
