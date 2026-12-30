/*
 * The order diagnosis (js/shared/orderDiagnosis.js) must agree with firestore.rules — in BOTH directions:
 *
 *   • a shop document the rules refuse must be NAMED (otherwise the customer sees a mystery "permission denied"), and
 *   • a document the rules accept must NOT be named (otherwise a working shop would be reported as broken).
 *
 * The test takes honest fixture documents, damages one field at a time in a dozen ways (missing, null, empty, text, numeric text, negative,
 * zero, fraction, true, list, map, timestamp), builds the order with the real client-side builder, runs it through the real rules (production-like
 * "tolerant" mode and strict mode) and compares the verdict with the diagnosis. A damage the builder itself refuses (stock, quantity, …) is a
 * customer-facing answer and is not compared.
 *
 * The same file covers the rules-revision probe (diagnostics/{uid}) and the pure helpers around it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { APP } from '../../js/shared/constants.js';
import { orderDocProblems, inventoryProblems, zoneProblems, couponProblems, moneyDiff, variantOf, maxPerOrderOf } from '../../js/shared/orderDiagnosis.js';
import { baseDb, commitBoth, failedOps, mkOrder, NOW, DAY, RULES_TEXT, tolerantEngine, strictEngine } from './harness.mjs';
import { Ts, FieldValue, structuredCloneDeep } from './rules-engine.mjs';

const DELETE = Symbol('delete');
const VARIANTS = [
  ['missing', DELETE], ['null', null], ['empty text', ''], ['text', 'abc'], ['numeric text', '10'], ['negative', -5], ['zero', 0],
  ['fraction', 1.5], ['true', true], ['false', false], ['list', []], ['map', {}], ['future time', new Ts(NOW + DAY)],
];

function damaged(db, path, field, value) {
  const copy = structuredCloneDeep(db.get(path));
  if (value === DELETE) delete copy[field]; else copy[field] = structuredCloneDeep(value);
  db.set(path, copy);
  return db;
}

/** Everything the diagnosis is shown for one order scenario. */
function problemsFor(db, sc) {
  const zoneId = sc.zone || 'in';
  const lines = (sc.lines || [{ key: 'p1', qty: 1 }]).map((l) => ({ key: l.key, inv: db.get(`inventory/${l.key}`) }));
  const zone = { id: zoneId, ...db.get(`shippingZones/${zoneId}`) };
  const coupon = sc.coupon ? { ...db.get(`coupons/${sc.coupon}`), code: sc.coupon } : null;
  return orderDocProblems({ lines, zone, coupon });
}

const stats = { trials: 0, builderRefused: 0, accepted: 0, refused: 0 };

/** One damaged document → null when the diagnosis and the rules agree, otherwise a sentence saying how they disagree. */
function trial(label, db, sc) {
  stats.trials += 1;
  const problems = problemsFor(db, sc);
  let built = null;
  try { built = mkOrder(db, sc); } catch { built = null; }
  if (!built) { stats.builderRefused += 1; return null; }                // the client itself says no (stock, quantity, address …): not a rules question
  const r = commitBoth(db, { uid: sc.uid || 'u1' }, built.ops);
  const accepted = r.tolerant.allowed;                                    // production-like: a failing branch of || does not sink the whole expression
  if (accepted) stats.accepted += 1; else stats.refused += 1;
  if (accepted && problems.length) return `${label}: the rules ACCEPT this order but the diagnosis reports ${JSON.stringify(problems.map((p) => `${p.doc}.${p.field}`))}`;
  if (!accepted && !problems.length) return `${label}: the rules REFUSE this order (${failedOps(r.tolerant).join(' | ')}) but the diagnosis found nothing to name`;
  return null;
}

/** Collects every disagreement of a group, so one run shows all of them. */
function agree(cases) {
  const bad = cases.map(([label, db, sc]) => trial(label, db, sc)).filter(Boolean);
  assert.deepEqual(bad, [], `${bad.length} disagreement(s) between the diagnosis and the rules`);
}

/* ───────────────────────── honest documents ───────────────────────── */

test('diagnosis: every honest fixture document is clean and its order is accepted', () => {
  const db = baseDb();
  for (const key of ['p1', 'p2', 'p3__v1', 'p4', 'p5', 'p6']) assert.deepEqual(inventoryProblems(key, db.get(`inventory/${key}`)), [], key);
  for (const id of ['in', 'out']) assert.deepEqual(zoneProblems({ id, ...db.get(`shippingZones/${id}`) }), [], id);
  for (const code of ['WELCOME10', 'SHIPFREE', 'CAT2', 'FIXED100', 'NOSALE', 'VIP', 'OLD', 'FUTURE', 'USED']) assert.deepEqual(couponProblems({ ...db.get(`coupons/${code}`), code }), [], code);
  const sc = { lines: [{ key: 'p1', qty: 1 }, { key: 'p2', qty: 1 }, { key: 'p3__v1', qty: 2 }, { key: 'p4', qty: 1 }, { key: 'p5', qty: 3 }], zone: 'out', district: 'Dhaka', coupon: 'WELCOME10' };
  assert.deepEqual(problemsFor(db, sc), []);
  const r = commitBoth(db, { uid: 'u1' }, mkOrder(db, sc).ops);
  assert.equal(r.tolerant.allowed, true, failedOps(r.tolerant).join(' | '));
  assert.equal(r.strict.allowed, true, failedOps(r.strict).join(' | '));
});

test('diagnosis: documents that are merely switched off are not data problems (the order says "unavailable" / "we do not deliver there")', () => {
  const db = baseDb();
  assert.deepEqual(inventoryProblems('pinactive', db.get('inventory/pinactive')), []);
  assert.deepEqual(inventoryProblems('nope', null), []);
  assert.deepEqual(zoneProblems({ id: 'off', ...db.get('shippingZones/off') }), []);
  assert.deepEqual(couponProblems({ ...db.get('coupons/OFF'), code: 'OFF' }), []);
});

test('diagnosis: optional inventory fields may be absent (the rules and the builder share the defaults)', () => {
  const db = baseDb();
  for (const field of ['maxPerOrder', 'reserved', 'track', 'allowBackorder', 'categoryId', 'variantId', 'salePrice', 'saleStart', 'saleEnd']) {   // (a tracked product without `stock` simply has none to sell)
    damaged(db, 'inventory/p1', field, DELETE);
    assert.deepEqual(problemsFor(db, {}), [], `without ${field}`);
    const r = commitBoth(db, { uid: 'u1' }, mkOrder(db, {}).ops);
    assert.equal(r.tolerant.allowed, true, `without ${field}: ${failedOps(r.tolerant).join(' | ')}`);
  }
});

/* ───────────────────────── the mirror property ───────────────────────── */

const INVENTORY_FIELDS = ['productId', 'variantId', 'categoryId', 'sku', 'price', 'salePrice', 'saleStart', 'saleEnd', 'stock', 'reserved', 'track', 'allowBackorder', 'maxPerOrder', 'active'];

test('mirror: one damaged field of a tracked, simple product — diagnosis and rules agree', () => {
  agree(INVENTORY_FIELDS.flatMap((field) => VARIANTS.map(([name, value]) => [`inventory/p1.${field} = ${name}`, damaged(baseDb(), 'inventory/p1', field, value), { lines: [{ key: 'p1', qty: 1 }] }])));
});

test('mirror: one damaged field of a product that is on sale — diagnosis and rules agree', () => {
  agree(['price', 'salePrice', 'saleStart', 'saleEnd'].flatMap((field) => VARIANTS.map(([name, value]) => [`inventory/p2.${field} = ${name}`, damaged(baseDb(), 'inventory/p2', field, value), { lines: [{ key: 'p2', qty: 1 }] }])));
});

test('mirror: one damaged field of an untracked product — diagnosis and rules agree', () => {
  agree(INVENTORY_FIELDS.flatMap((field) => VARIANTS.map(([name, value]) => [`inventory/p4.${field} = ${name}`, damaged(baseDb(), 'inventory/p4', field, value), { lines: [{ key: 'p4', qty: 1 }] }])));
});

test('mirror: one damaged field of a variant — diagnosis and rules agree', () => {
  agree(['productId', 'variantId', 'categoryId', 'price', 'stock', 'reserved', 'track'].flatMap((field) => VARIANTS.map(([name, value]) => [`inventory/p3__v1.${field} = ${name}`, damaged(baseDb(), 'inventory/p3__v1', field, value), { lines: [{ key: 'p3__v1', qty: 1 }] }])));
});

test('mirror: one damaged field of a back-orderable product — diagnosis and rules agree', () => {
  agree(['stock', 'reserved', 'allowBackorder', 'track'].flatMap((field) => VARIANTS.map(([name, value]) => [`inventory/p6.${field} = ${name}`, damaged(baseDb(), 'inventory/p6', field, value), { lines: [{ key: 'p6', qty: 1 }] }])));
});

test('mirror: one damaged field of a shipping zone — diagnosis and rules agree', () => {
  // (the interpreter compares two timestamps by identity where Firestore compares them by value, and nobody stores a zone's name as a time: that one variant is skipped)
  agree(['name', 'districts', 'fee', 'freeOver', 'active'].flatMap((field) => VARIANTS.filter(([name]) => !(field === 'name' && name === 'future time')).flatMap(([name, value]) => [
    [`shippingZones/in.${field} = ${name}`, damaged(baseDb(), 'shippingZones/in', field, value), { zone: 'in', lines: [{ key: 'p1', qty: 1 }] }],
    [`shippingZones/out.${field} = ${name}`, damaged(baseDb(), 'shippingZones/out', field, value), { zone: 'out', district: 'Dhaka', lines: [{ key: 'p1', qty: 6 }] }],
  ])));
});

const COUPON_FIELDS = ['type', 'value', 'maxDiscount', 'minOrder', 'appliesTo', 'productIds', 'categoryIds', 'excludeSaleItems', 'startsAt', 'endsAt', 'usageLimit', 'usedCount', 'perCustomerLimit', 'customerIds', 'active'];

test('mirror: one damaged field of a coupon — diagnosis and rules agree', () => {
  const scenarios = [
    ['WELCOME10', { coupon: 'WELCOME10', lines: [{ key: 'p1', qty: 1 }] }],
    ['FIXED100', { coupon: 'FIXED100', lines: [{ key: 'p1', qty: 1 }] }],
    ['SHIPFREE', { coupon: 'SHIPFREE', lines: [{ key: 'p1', qty: 1 }] }],
    ['CAT2', { coupon: 'CAT2', lines: [{ key: 'p2', qty: 1 }] }],
    ['NOSALE', { coupon: 'NOSALE', lines: [{ key: 'p1', qty: 1 }] }],
  ];
  agree(scenarios.flatMap(([code, sc]) => COUPON_FIELDS.flatMap((field) => VARIANTS.map(([name, value]) => [`coupons/${code}.${field} = ${name}`, damaged(baseDb(), `coupons/${code}`, field, value), sc]))));
});

test('mirror: the trials really exercised both verdicts', () => {
  assert.ok(stats.trials > 1500, `only ${stats.trials} trials ran`);
  assert.ok(stats.accepted > 300, `only ${stats.accepted} damaged orders were accepted by the rules — the "no false alarm" half is not being tested`);
  assert.ok(stats.refused > 300, `only ${stats.refused} damaged orders were refused by the rules — the "every refusal is explained" half is not being tested`);
  console.log(`      ${stats.trials} damaged documents: ${stats.refused} refused by the rules (each one named by the diagnosis), ${stats.accepted} accepted (none named), ${stats.builderRefused} refused by the client itself (stock, quantity …)`);
});

/* ───────────────────────── what is reported, and how ───────────────────────── */

test('diagnosis: a problem names the document, the field and a code the data layer can translate', () => {
  const db = baseDb();
  damaged(db, 'inventory/p1', 'price', '1000');
  damaged(db, 'shippingZones/in', 'active', DELETE);
  damaged(db, 'coupons/WELCOME10', 'usedCount', DELETE);
  const sc = { zone: 'in', coupon: 'WELCOME10', lines: [{ key: 'p1', qty: 1 }] };
  assert.deepEqual(problemsFor(db, sc), [
    { doc: 'inventory/p1', code: 'price', field: 'price' },
    { doc: 'shippingZones/in', code: 'zoneActive', field: 'active' },
    { doc: 'coupons/WELCOME10', code: 'couponUsedCount', field: 'usedCount' },
  ]);
});

test('diagnosis: a missing "active" flag on a zone is a problem, a false one is not (the storefront treats a missing flag as on; the rules do not)', () => {
  assert.deepEqual(zoneProblems({ id: 'z', name: 'Z', districts: ['Dhaka'], fee: 100 }).map((p) => p.code), ['zoneActive']);
  assert.deepEqual(zoneProblems({ id: 'z', name: 'Z', districts: ['Dhaka'], fee: 100, active: false }), []);
  assert.deepEqual(zoneProblems({ id: 'z', name: 'Z', districts: ['Dhaka'], fee: 100, active: true }), []);
});

test('diagnosis: a document whose id does not match its product (and variant) is named — the builder refuses such a line, so only a direct check can see it', () => {
  const db = baseDb();
  assert.deepEqual(inventoryProblems('p3__v1', db.get('inventory/p3__v1')), []);
  assert.deepEqual(inventoryProblems('p3', db.get('inventory/p3__v1')), [{ doc: 'inventory/p3', code: 'key', field: 'productId' }]);
  assert.deepEqual(inventoryProblems('p1__x', db.get('inventory/p1')), [{ doc: 'inventory/p1__x', code: 'key', field: 'productId' }]);
  assert.throws(() => mkOrder(damaged(baseDb(), 'inventory/p1', 'variantId', 'abc'), {}), (e) => e.code === 'key', 'the builder refuses it, which is why the data layer asks the diagnosis for the reason');
});

test('diagnosis: an empty variantId means "no variant" — the builder writes null, so the rules accept the order', () => {
  const db = baseDb();
  damaged(db, 'inventory/p1', 'variantId', '');
  assert.equal(variantOf(db.get('inventory/p1')), null);
  const b = mkOrder(db, {});
  assert.equal(b.order.items.p1.variantId, null);
  assert.equal(commitBoth(db, { uid: 'u1' }, b.ops).tolerant.allowed, true);
  assert.deepEqual(problemsFor(db, {}), []);
});

test('diagnosis: a missing maxPerOrder means the platform maximum on both sides', () => {
  assert.equal(maxPerOrderOf({}), 50);
  assert.equal(maxPerOrderOf({ maxPerOrder: 3 }), 3);
  const db = baseDb();
  damaged(db, 'inventory/p5', 'maxPerOrder', DELETE);
  const ok = commitBoth(db, { uid: 'u1' }, mkOrder(db, { lines: [{ key: 'p5', qty: 50 }] }).ops);
  assert.equal(ok.tolerant.allowed, true, failedOps(ok.tolerant).join(' | '));
  assert.throws(() => mkOrder(db, { lines: [{ key: 'p5', qty: 51 }] }), /Maximum 50/);
});

test('diagnosis: an order line never carries an empty name', () => {
  const db = baseDb();
  const b = mkOrder(db, { lines: [{ key: 'p1', qty: 1, name: '' }] });
  assert.equal(b.order.items.p1.name, 'SKU-1');
  damaged(db, 'inventory/p1', 'sku', '');
  assert.equal(mkOrder(db, { lines: [{ key: 'p1', qty: 1, name: '' }] }).order.items.p1.name, 'p1');
});

/* ───────────────────────── moneyDiff ───────────────────────── */

test('moneyDiff: identical orders have no difference; a moved price, delivery charge, quantity or coupon is named', () => {
  const db = baseDb();
  const a = mkOrder(db, { lines: [{ key: 'p1', qty: 2 }, { key: 'p5', qty: 1 }], coupon: 'WELCOME10' });
  assert.deepEqual(moneyDiff(a, mkOrder(db, { lines: [{ key: 'p1', qty: 2 }, { key: 'p5', qty: 1 }], coupon: 'WELCOME10' })), []);
  damaged(db, 'inventory/p1', 'price', 1200);
  const priceMoved = moneyDiff(a, mkOrder(db, { lines: [{ key: 'p1', qty: 2 }, { key: 'p5', qty: 1 }], coupon: 'WELCOME10' }));
  assert.ok(priceMoved.some((d) => d.what === 'unitPrice' && d.key === 'p1' && d.from === 1000 && d.to === 1200), JSON.stringify(priceMoved));
  assert.ok(priceMoved.some((d) => d.what === 'total'));
  const db2 = baseDb();
  const base = mkOrder(db2, {});
  damaged(db2, 'shippingZones/in', 'fee', 90);
  assert.deepEqual(moneyDiff(base, mkOrder(db2, {})).map((d) => d.what), ['shipping', 'total']);
  assert.ok(moneyDiff(mkOrder(baseDb(), { coupon: 'WELCOME10' }), mkOrder(baseDb(), {})).some((d) => d.what === 'coupon'));
});

/* ───────────────────────── the rules-revision probe ───────────────────────── */

const probe = (engine, { uid = 'u1', as = 'u1', data, db = baseDb(), op = 'set' } = {}) => engine.evaluateBatch({
  db, auth: as ? { uid: as } : null, now: NOW, writes: [{ op, key: `diagnostics/${uid}`, data: data === undefined ? { rules: APP.rulesRevision, at: FieldValue.serverTimestamp() } : data }],
}).allowed;

test('probe: the site\'s own revision and the server clock are accepted, in both engine modes, for create and for update', () => {
  for (const engine of [strictEngine, tolerantEngine]) {
    assert.equal(probe(engine), true);
    const db = baseDb(); db.set('diagnostics/u1', { rules: 1, at: new Ts(NOW - DAY) });
    assert.equal(probe(engine, { db }), true, 'a second write (update) is accepted too');
  }
});

test('probe: older sites (a smaller revision) are accepted, newer sites (a bigger revision) are refused — that refusal is how "your rules are out of date" is proven', () => {
  for (const [rules, ok] of [[1, true], [0, false], [2, false], [99, false], ['1', false], [1.5, false], [null, false], [true, false]]) {
    assert.equal(probe(tolerantEngine, { data: { rules, at: FieldValue.serverTimestamp() } }), ok, `rules: ${JSON.stringify(rules)}`);
  }
});

test('probe: only the owner, only the two known fields, only the server time, no delete', () => {
  assert.equal(probe(tolerantEngine, { as: 'u2' }), false, 'someone else\'s document');
  assert.equal(probe(tolerantEngine, { as: null }), false, 'signed out');
  assert.equal(probe(tolerantEngine, { data: { rules: 1, at: FieldValue.serverTimestamp(), extra: 1 } }), false, 'extra field');
  assert.equal(probe(tolerantEngine, { data: { rules: 1 } }), false, 'no server time');
  assert.equal(probe(tolerantEngine, { data: { rules: 1, at: new Ts(NOW - 1000) } }), false, 'a client-chosen time');
  const db = baseDb(); db.set('diagnostics/u1', { rules: 1, at: new Ts(NOW) });
  assert.equal(probe(tolerantEngine, { db, op: 'delete', data: undefined }), false, 'delete');
});

test('probe: reads are for the owner only', () => {
  const db = baseDb(); db.set('diagnostics/u1', { rules: 1, at: new Ts(NOW) });
  for (const [who, ok] of [['u1', true], ['u2', false], ['sa', false], [null, false]]) {
    for (const engine of [strictEngine, tolerantEngine]) assert.equal(engine.read({ db, auth: who ? { uid: who } : null, now: NOW, key: 'diagnostics/u1' }).allowed, ok, `${who}`);
  }
});

test('probe: the revision in firestore.rules is the revision the site asks for', () => {
  const block = RULES_TEXT.slice(RULES_TEXT.indexOf('match /diagnostics/{uid}'));
  const upper = Number((block.match(/request\.resource\.data\.rules <= (\d+)/) || [])[1]);
  const lower = Number((block.match(/request\.resource\.data\.rules >= (\d+)/) || [])[1]);
  assert.equal(upper, APP.rulesRevision, 'the rules accept exactly the revisions up to APP.rulesRevision');
  assert.equal(lower, 1);
});
