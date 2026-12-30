/*
 * Three things about the order batch that the other order tests cannot say:
 *
 *  1. COST — Firestore evaluates at most 1,000 expressions per request and answers "permission denied" beyond that, which looks exactly like
 *     a forged request. The interpreter counts every evaluated node of the rule (the pessimistic reading of "expression"); the guards below keep
 *     each write of an order batch well inside the limit, so an honest customer is never refused for being too expensive to check.
 *  2. WHERE THE CHECKS LIVE — to get there, the checks of one order line moved into the inventory rule and the coupon conditions / discount maths
 *     into the coupon rule. Every forged value must still be refused, and the refusal must come from the rule that now owns the check.
 *  3. INCOMPLETE INVENTORY DOCUMENTS — fields the client treats as optional fall back to the same defaults in the rules, so a half-filled document
 *     never turns into a mystery denial at checkout.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { baseDb, commitBoth, failedOps, inventoryDoc, mkOrder, NOW, strictEngine, toWrites } from './harness.mjs';

const clone = (v) => structuredClone(v);
const orderOp = (ops) => ops.find((o) => o.path.startsWith('orders/'));
const opAt = (ops, path) => ops.find((o) => o.path === path);

const BKASH = { method: 'bkash', trxId: '8n7a6d5ee3', senderNumber: '01812345678' };
const FIVE = [{ key: 'p1', qty: 1 }, { key: 'p2', qty: 1 }, { key: 'p3__v1', qty: 2 }, { key: 'p4', qty: 1 }, { key: 'p5', qty: 3 }];

/* ───────────────────────── 1. cost ───────────────────────── */

const LIMIT = 1000;                  // Firestore: expressions evaluated per request
const PER_WRITE_BUDGET = 800;        // what one write of an order batch may cost; raising it must be a decision, not an accident
const ONE_LINE_BATCH_BUDGET = 950;   // the common order (one line, cash on delivery): even all its writes together stay below the limit

const SCENARIOS = {
  '1 line, cash on delivery': {},
  '3 lines, cash on delivery': { lines: FIVE.slice(0, 3) },
  '5 lines, cash on delivery': { lines: FIVE },
  '5 lines + percent coupon + bKash': { zone: 'out', district: 'Dhaka', coupon: 'WELCOME10', lines: FIVE, payment: BKASH },
  '5 lines + category coupon + bKash': { zone: 'out', district: 'Dhaka', coupon: 'CAT2', lines: FIVE, payment: BKASH },
  '5 lines + coupon that skips sale items + bKash': { zone: 'out', district: 'Dhaka', coupon: 'NOSALE', lines: FIVE, payment: BKASH },
  '5 lines + free-shipping coupon + Nagad': { zone: 'out', district: 'Dhaka', coupon: 'SHIPFREE', lines: FIVE, payment: { ...BKASH, method: 'nagad' } },
};

function measure(over) {
  const db = baseDb();
  const b = mkOrder(db, over);
  const r = strictEngine.evaluateBatch({ db, auth: { uid: 'u1' }, now: NOW, writes: toWrites(b.ops) });
  assert.equal(r.allowed, true, `an honest order must be allowed: ${failedOps(r).join(' | ')}`);
  const writes = r.results.map((x) => ({ key: x.key, nodes: x.nodes }));
  return { writes, heaviest: writes.reduce((m, x) => (x.nodes > m.nodes ? x : m)), total: writes.reduce((s, x) => s + x.nodes, 0), lines: b.ops.length };
}

test('cost: every write of an order batch stays well below the expression limit, for the heaviest orders the shop allows', () => {
  const rows = [];
  for (const [name, over] of Object.entries(SCENARIOS)) {
    const m = measure(over);
    rows.push([name, m.heaviest.key.split('/')[0], m.heaviest.nodes, m.total]);
    assert.ok(m.heaviest.nodes < LIMIT, `${name}: ${m.heaviest.key} costs ${m.heaviest.nodes} — over Firestore's limit of ${LIMIT}`);
    assert.ok(m.heaviest.nodes <= PER_WRITE_BUDGET, `${name}: ${m.heaviest.key} costs ${m.heaviest.nodes}, budget ${PER_WRITE_BUDGET}`);
  }
  console.log('      expression cost (every evaluated node counted; limit 1,000 per request):');
  for (const [name, kind, nodes, total] of rows) console.log(`        ${name.padEnd(48)} heaviest write: ${kind.padEnd(10)} ${String(nodes).padStart(4)}   whole batch: ${String(total).padStart(5)}`);
});

test('cost: the common order (one line, cash on delivery) stays below the limit even if all its writes were counted together', () => {
  const m = measure({});
  assert.ok(m.total <= ONE_LINE_BATCH_BUDGET, `the three writes cost ${m.total} together (budget ${ONE_LINE_BATCH_BUDGET}): ${m.writes.map((w) => `${w.key.split('/')[0]} ${w.nodes}`).join(', ')}`);
});

test('cost: the counter is alive — more lines and a coupon cost more, and it is deterministic', () => {
  const one = measure({}).total;
  const five = measure({ lines: FIVE }).total;
  const coupon = measure({ zone: 'out', district: 'Dhaka', coupon: 'CAT2', lines: FIVE, payment: BKASH }).total;
  assert.ok(one > 0 && five > one && coupon > five, `${one} < ${five} < ${coupon}`);
  assert.equal(measure({}).total, one);
});

test('cost: the access-call budget still holds for the heaviest order (10 per write, 20 per batch)', () => {
  const db = baseDb();
  const b = mkOrder(db, SCENARIOS['5 lines + category coupon + bKash']);
  const r = strictEngine.evaluateBatch({ db, auth: { uid: 'u1' }, now: NOW, writes: toWrites(b.ops) });
  assert.ok(Math.max(...r.results.map((x) => x.calls)) <= 10, 'at most 10 per write');
  assert.ok(r.totalCalls <= 20, `at most 20 per batch, used ${r.totalCalls}`);
});

/* ───────────────────────── 2. where the checks live ───────────────────────── */

function refused(name, { setup, make, mutate, by }) {
  test(`${name} → refused by the ${by.split('/')[0]} rule`, () => {
    const db = baseDb();
    if (setup) setup(db);
    const b = mkOrder(db, make);
    const ops = clone(b.ops);
    mutate(orderOp(ops).data, ops, db);
    const r = commitBoth(db, { uid: 'u1' }, ops);
    assert.equal(r.strict.allowed, false, 'strict engine allowed a forged request');
    assert.equal(r.tolerant.allowed, false, 'tolerant (production-like) engine allowed a forged request');
    for (const [engine, res] of [['strict', r.strict], ['tolerant', r.tolerant]]) {
      assert.ok(failedOps(res).some((s) => s.includes(by)), `${engine}: expected the refusal to come from ${by}, got: ${failedOps(res).join(' | ')}`);
    }
  });
}
const retotal = (o, { subtotal, shipping = 70, discount = 0, eligible = 0 }) => {
  Object.assign(o.totals, { subtotal, shipping, discount, eligibleSubtotal: eligible, total: subtotal - discount + shipping });
  o.payment.amountDue = o.totals.total;
};

/* — one order line (inventory rule) — */
const LINE = { make: {}, by: 'inventory/p1' };
refused('line: an extra field on a line', { ...LINE, mutate: (o) => { o.items.p1.discount = 5; } });
refused('line: a line total that is not price × quantity, with every sum adjusted to match', {
  ...LINE, mutate: (o) => { o.items.p1.lineTotal = 10; retotal(o, { subtotal: 10 }); },
});
refused('line: three pieces reserved but only one paid for (the stock and the sums are consistent)', {
  ...LINE,
  mutate: (o, ops) => { o.items.p1.qty = 3; opAt(ops, 'inventory/p1').data.reserved = { $op: 'inc', n: 3 }; },   // lineTotal stays 1,000, so every sum still adds up
});
refused('line: a fractional quantity (consistent in every other way)', {
  ...LINE,
  mutate: (o, ops) => { o.items.p1.qty = 1.5; o.items.p1.lineTotal = 1500; retotal(o, { subtotal: 1500 }); opAt(ops, 'inventory/p1').data.reserved = { $op: 'inc', n: 1.5 }; },
});
refused('line: a quantity of zero', {
  ...LINE,
  mutate: (o, ops) => { o.items.p1.qty = 0; o.items.p1.lineTotal = 0; retotal(o, { subtotal: 0 }); opAt(ops, 'inventory/p1').data.reserved = { $op: 'inc', n: 0 }; },
});
refused('line: more than the per-order maximum of 5 (stock, reservation and sums all consistent)', {
  ...LINE,
  mutate: (o, ops) => { o.items.p1.qty = 6; o.items.p1.lineTotal = 6000; retotal(o, { subtotal: 6000 }); opAt(ops, 'inventory/p1').data.reserved = { $op: 'inc', n: 6 }; },
});
refused('line: more than the stock that is left (the per-order maximum is raised so it is not the reason)', {
  setup: (db) => db.set('inventory/p1', inventoryDoc({ stock: 4, maxPerOrder: 50 })),
  make: { lines: [{ key: 'p1', qty: 4 }] }, by: 'inventory/p1',
  mutate: (o, ops) => { o.items.p1.qty = 5; o.items.p1.lineTotal = 5000; retotal(o, { subtotal: 5000 }); opAt(ops, 'inventory/p1').data.reserved = { $op: 'inc', n: 5 }; },
});
refused('line: a quantity of 51 (the rules cap every line at 50)', {
  setup: (db) => db.set('inventory/big', inventoryDoc({ productId: 'big', sku: 'BIG', price: 10, track: false, stock: 0, maxPerOrder: 100 })),
  make: { lines: [{ key: 'big', qty: 50 }] },
  by: 'inventory/big',
  mutate: (o) => { o.items.big.qty = 51; o.items.big.lineTotal = 510; retotal(o, { subtotal: 510 }); },
});
refused('line: the variant in the line is not the one in the key', {
  make: { lines: [{ key: 'p3__v1', qty: 1 }] }, by: 'inventory/p3__v1',
  mutate: (o) => { o.items.p3__v1.variantId = 'v9'; },
});
refused('line: a name longer than 200 characters', { ...LINE, mutate: (o) => { o.items.p1.name = 'x'.repeat(201); } });
refused('line: an image that is not text', { ...LINE, mutate: (o) => { o.items.p1.image = 12345; } });
refused('line: a SKU longer than 60 characters', { ...LINE, mutate: (o) => { o.items.p1.sku = 'S'.repeat(61); } });
refused('line: a variant label longer than 120 characters', { ...LINE, mutate: (o) => { o.items.p1.variantLabel = 'L'.repeat(121); } });
refused('line: the product in the line is not the product of the inventory document', { ...LINE, mutate: (o) => { o.items.p1.productId = 'p2'; } });
refused('line: the category in the line is not the one of the inventory document', { ...LINE, mutate: (o) => { o.items.p1.categoryId = 'c9'; } });

test('line: an empty product name is fine (it is only a label); the order is still tied to the real price', () => {
  const db = baseDb();
  const b = mkOrder(db);
  const ops = clone(b.ops);
  orderOp(ops).data.items.p1.name = '';
  const r = commitBoth(db, { uid: 'u1' }, ops);
  assert.equal(r.strict.allowed, true, failedOps(r.strict).join(' | '));
  assert.equal(r.tolerant.allowed, true, failedOps(r.tolerant).join(' | '));
});

/* — which lines the order has (order rule) — */
refused('shape: an extra, unreferenced entry in items', { make: {}, by: 'orders/', mutate: (o) => { o.items.junk = clone(o.items.p1); } });
refused('shape: the same key twice in itemOrder', { make: {}, by: 'orders/', mutate: (o) => { o.itemOrder = ['p1', 'p1']; } });
refused('shape: the same key twice, hiding an unreferenced entry (the sizes match and the sums are consistent)', {
  make: {}, by: 'orders/',
  mutate: (o) => { o.itemOrder = ['p1', 'p1']; o.items.junk = clone(o.items.p1); retotal(o, { subtotal: 2000 }); },   // p1 counted twice, so the money adds up
});
refused('shape: itemOrder names a line that is not in items', { make: {}, by: 'orders/', mutate: (o) => { o.itemOrder = ['p2']; } });
refused('shape: a second line whose stock is never reserved', {
  make: { lines: [{ key: 'p1', qty: 1 }, { key: 'p5', qty: 1 }] }, by: 'orders/',
  mutate: (o, ops) => { ops.splice(ops.findIndex((x) => x.path === 'inventory/p5'), 1); },
});
refused('shape: a second line reserved by somebody else\'s order id', {
  make: { lines: [{ key: 'p1', qty: 1 }, { key: 'p5', qty: 1 }] }, by: 'orders/',
  mutate: (o, ops) => { opAt(ops, 'inventory/p5').data.lastOrderId = 'SV-261026-ZZZZZZ'; },
});

/* — the coupon (coupon rule) — */
const COUPON = (code, make = {}) => ({ make: { coupon: code, ...make }, by: `coupons/${code}` });
refused('coupon: a bigger discount than the percentage gives', {
  ...COUPON('WELCOME10'), mutate: (o) => retotal(o, { subtotal: 1000, discount: 300, eligible: 1000 }),
});
refused('coupon: the percentage cap is exceeded (10% of 2,250 is 225, the cap is 200)', {
  ...COUPON('WELCOME10', { lines: [{ key: 'p5', qty: 5 }] }), mutate: (o) => retotal(o, { subtotal: 2250, discount: 225, eligible: 2250 }),
});
refused('coupon: no discount at all but the coupon is used up anyway', {
  ...COUPON('WELCOME10'), mutate: (o) => retotal(o, { subtotal: 1000, discount: 0, eligible: 1000 }),
});
refused('coupon: a category coupon that claims the whole order is eligible', {
  ...COUPON('CAT2', { lines: [{ key: 'p1', qty: 1 }, { key: 'p4', qty: 2 }] }),
  mutate: (o) => retotal(o, { subtotal: 1600, discount: 320, eligible: 1600 }),
});
refused('coupon: a coupon that skips sale items claims the sale item', {
  ...COUPON('NOSALE', { lines: [{ key: 'p1', qty: 1 }, { key: 'p2', qty: 1 }] }),
  mutate: (o) => retotal(o, { subtotal: 2500, discount: 200, eligible: 2500 }),
});
refused('coupon: a fixed discount larger than the fixed amount', {
  ...COUPON('FIXED100', { lines: [{ key: 'p4', qty: 2 }] }), mutate: (o) => retotal(o, { subtotal: 600, discount: 150, eligible: 600 }),
});
refused('coupon: a free-shipping coupon that also claims a discount', {
  ...COUPON('SHIPFREE'), mutate: (o) => retotal(o, { subtotal: 1000, shipping: 0, discount: 100, eligible: 1000 }),
});
refused('coupon: a percent coupon that also claims free shipping', {
  make: { coupon: 'WELCOME10' }, by: 'orders/', mutate: (o) => retotal(o, { subtotal: 1000, shipping: 0, discount: 100, eligible: 1000 }),
});
refused('coupon: a free-shipping coupon but the shipping is charged', {
  make: { coupon: 'SHIPFREE' }, by: 'orders/', mutate: (o) => retotal(o, { subtotal: 1000, shipping: 70, discount: 0, eligible: 1000 }),
});
refused('coupon: the order names a coupon but never redeems it', {
  make: { coupon: 'WELCOME10' }, by: 'orders/',
  mutate: (o, ops) => { for (const p of ['coupons/WELCOME10', 'couponUsage/WELCOME10__u1']) ops.splice(ops.findIndex((x) => x.path === p), 1); },
});
refused('coupon: redeemed for a different code than the order names', {
  make: { coupon: 'WELCOME10' }, by: 'orders/', mutate: (o) => { o.couponCode = 'FIXED100'; },
});

test('coupon: the honest versions of those orders are accepted (the refusals above are not accidents)', () => {
  const cases = [
    ['WELCOME10', {}], ['WELCOME10', { lines: [{ key: 'p5', qty: 5 }] }], ['CAT2', { lines: [{ key: 'p1', qty: 1 }, { key: 'p4', qty: 2 }] }],
    ['NOSALE', { lines: [{ key: 'p1', qty: 1 }, { key: 'p2', qty: 1 }] }], ['FIXED100', { lines: [{ key: 'p4', qty: 2 }] }], ['SHIPFREE', {}],
  ];
  for (const [code, make] of cases) {
    const db = baseDb();
    const b = mkOrder(db, { coupon: code, ...make });
    const r = commitBoth(db, { uid: 'u1' }, b.ops);
    assert.equal(r.strict.allowed, true, `${code}: ${failedOps(r.strict).join(' | ')}`);
    assert.equal(r.tolerant.allowed, true, `${code}: ${failedOps(r.tolerant).join(' | ')}`);
  }
});

/* ───────────────────────── 3. incomplete inventory documents ───────────────────────── */

test('an inventory document without the optional fields can still be ordered from (same defaults on both sides)', () => {
  const db = baseDb();
  const doc = inventoryDoc({ productId: 'pinc', sku: 'INC', price: 250, stock: 40 });
  for (const f of ['maxPerOrder', 'allowBackorder', 'variantId', 'categoryId', 'saleStart', 'saleEnd', 'salePrice']) delete doc[f];
  db.set('inventory/pinc', doc);
  const b = mkOrder(db, { lines: [{ key: 'pinc', qty: 20 }] });          // no per-order maximum: 20 is fine
  assert.equal(b.order.items.pinc.categoryId, '');
  const r = commitBoth(db, { uid: 'u1' }, b.ops);
  assert.equal(r.strict.allowed, true, failedOps(r.strict).join(' | '));
  assert.equal(r.tolerant.allowed, true, failedOps(r.tolerant).join(' | '));
  assert.equal(r.strict.dbAfter.get('inventory/pinc').reserved, 20);
});

test('a tracked document that never had a `reserved` field starts counting from zero', () => {
  const db = baseDb();
  const doc = inventoryDoc({ productId: 'pnew', sku: 'NEW', price: 100, stock: 5 });
  delete doc.reserved;
  db.set('inventory/pnew', doc);
  const b = mkOrder(db, { lines: [{ key: 'pnew', qty: 2 }] });
  const r = commitBoth(db, { uid: 'u1' }, b.ops);
  assert.equal(r.strict.allowed, true, failedOps(r.strict).join(' | '));
  assert.equal(r.strict.dbAfter.get('inventory/pnew').reserved, 2);
});

test('a document without a `track` flag is treated as untracked: orderable, and nothing is reserved', () => {
  const db = baseDb();
  const doc = inventoryDoc({ productId: 'pmade', sku: 'MADE', price: 100, stock: 0 });
  delete doc.track;
  db.set('inventory/pmade', doc);
  const b = mkOrder(db, { lines: [{ key: 'pmade', qty: 3 }] });
  const r = commitBoth(db, { uid: 'u1' }, b.ops);
  assert.equal(r.strict.allowed, true, failedOps(r.strict).join(' | '));
  assert.equal(r.strict.dbAfter.get('inventory/pmade').reserved, 0);
});
