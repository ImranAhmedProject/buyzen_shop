/*
 * Why would firestore.rules refuse an order that the client built honestly?
 *
 * The order builder is lenient: it fills in defaults, ignores odd fields and happily builds an order from a half-written
 * inventory / shipping-zone / coupon document. The rules are strict: a missing or mistyped field inside the rule makes the
 * whole write fail, and Firestore answers every such failure with the same "permission denied". This module is the bridge:
 * it names, BEFORE anything is sent, the documents whose shape the rules cannot digest, so the customer and the shop owner
 * are told what is wrong instead of a generic "prices or stock changed".
 *
 *   inventoryProblems(key, inv)   fields of inventory/{key} that reserveOk() / lineOk() cannot evaluate
 *   zoneProblems(zone)            fields of shippingZones/{id} that validPricing() / baseShip() cannot evaluate
 *   couponProblems(coupon)        fields of coupons/{code} that redeem() / redeemOk() / couponDiscount() cannot evaluate
 *   orderDocProblems({lines, zone, coupon})
 *   moneyDiff(a, b)               what moved between two built orders (price, quantity, totals)
 *
 * Every problem is { doc: 'inventory/abc', code, field } — plain data. The data layer (js/data/orders.js) turns the codes into
 * sentences in the shop's languages; the admin Setup page lists them for the whole catalogue.
 *
 * The checks mirror the rules, no more and no less (tests/rules/orderDiagnosis.rules.test.mjs runs every field of every document
 * through BOTH this module and the rules interpreter and fails when "denied" and "problem found" ever disagree):
 *   - only what makes the rules evaluate to an error or false for an otherwise honest order is reported;
 *   - fields the rules read with get(field, default) may be missing — only a PRESENT value of the wrong type is a problem;
 *   - a document that is merely switched off (active: false) is not a data problem: it is "unavailable" and the builder says so.
 */
import { LIMITS } from './constants.js';
import { lineKey } from './id.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isStr = (v) => typeof v === 'string';
const isTime = (v) => !!v && typeof v.toMillis === 'function';
const isList = (v) => Array.isArray(v);
// The rules read `size()` of whatever stands in customerIds: an empty text or an empty map happens to behave like an empty list there.
const isEmpty = (v) => v === '' || (!!v && typeof v === 'object' && !Array.isArray(v) && typeof v.toMillis !== 'function' && Object.keys(v).length === 0);

/** The variant id as the order line stores it: a non-empty string, or null (the builder and lineKey() treat '' and null alike). */
export const variantOf = (inv) => (inv && inv.variantId ? inv.variantId : null);

/* ───────────────────────── inventory/{key} ───────────────────────── */

export function inventoryProblems(key, inv) {
  const out = [];
  if (!inv || inv.active !== true) return out;                       // missing / switched off → "unavailable", not a data problem
  const add = (code, field) => out.push({ doc: `inventory/${key}`, code, field });

  if (!isNum(inv.price) || inv.price < 0) add('price', 'price');
  const saleLive = isNum(inv.salePrice) && isNum(inv.price) && inv.salePrice < inv.price;
  if (inv.salePrice != null && (!isNum(inv.salePrice) || inv.salePrice < 0)) add('salePrice', 'salePrice');
  if (saleLive) for (const f of ['saleStart', 'saleEnd']) if (inv[f] != null && !isTime(inv[f])) add('saleDate', f);

  if (!isStr(inv.productId) || inv.productId === '') add('productId', 'productId');
  else {
    const v = variantOf(inv);
    if (v !== null && !isStr(v)) add('variantId', 'variantId');
    else if (lineKey(inv.productId, v) !== key) add('key', 'productId');
  }
  if (inv.categoryId !== undefined && (!isStr(inv.categoryId) || inv.categoryId.length > 60)) add('categoryId', 'categoryId');
  if (inv.maxPerOrder !== undefined && !isNum(inv.maxPerOrder)) add('maxPerOrder', 'maxPerOrder');
  if (inv.track === true) {
    if (inv.reserved !== undefined && !isNum(inv.reserved)) add('reserved', 'reserved');
    if (inv.allowBackorder !== true && inv.stock !== undefined && !isNum(inv.stock)) add('stock', 'stock');
  }
  return out;
}

/* ───────────────────────── shippingZones/{id} ───────────────────────── */

export function zoneProblems(zone) {
  const out = [];
  if (!zone || zone.active === false) return out;                    // deliberately switched off → "we do not deliver there"
  const add = (code, field) => out.push({ doc: `shippingZones/${zone.id}`, code, field });
  if (zone.active !== true) add('zoneActive', 'active');             // the rules demand `active == true`; a missing flag is NOT "on"
  if (zone.name === undefined) add('zoneName', 'name');             // the rules compare it with the order's zoneName: absent → error (any present value matches itself)
  if (!isList(zone.districts)) add('zoneDistricts', 'districts');
  if (!isNum(zone.fee)) add('zoneFee', 'fee');
  if (zone.freeOver != null && !isNum(zone.freeOver)) add('zoneFreeOver', 'freeOver');
  return out;
}

/* ───────────────────────── coupons/{code} ───────────────────────── */

export function couponProblems(coupon) {
  const out = [];
  if (!coupon || coupon.active !== true) return out;                 // an inactive coupon is a business answer ("not active")
  const add = (code, field) => out.push({ doc: `coupons/${coupon.code}`, code, field });
  if (coupon.type === undefined) add('couponType', 'type');                      // a present value of any kind is simply "not percent / not fixed" to the rules
  else if ((coupon.type === 'percent' || coupon.type === 'fixed') && !isNum(coupon.value)) add('couponValue', 'value');
  if (coupon.type === 'percent' && coupon.maxDiscount != null && !isNum(coupon.maxDiscount)) add('couponMaxDiscount', 'maxDiscount');
  if (coupon.appliesTo === undefined) add('couponAppliesTo', 'appliesTo');
  else if (coupon.appliesTo === 'products' && !isList(coupon.productIds)) add('couponProducts', 'productIds');
  else if (coupon.appliesTo === 'categories' && !isList(coupon.categoryIds)) add('couponCategories', 'categoryIds');
  if (!isNum(coupon.usedCount)) add('couponUsedCount', 'usedCount');
  if (coupon.usageLimit != null && !isNum(coupon.usageLimit)) add('couponUsageLimit', 'usageLimit');
  if (coupon.perCustomerLimit != null && !isNum(coupon.perCustomerLimit)) add('couponPerCustomer', 'perCustomerLimit');
  if (coupon.minOrder !== undefined && !isNum(coupon.minOrder)) add('couponMinOrder', 'minOrder');
  if (coupon.customerIds != null && !isList(coupon.customerIds) && !isEmpty(coupon.customerIds)) add('couponCustomers', 'customerIds');
  for (const f of ['startsAt', 'endsAt']) if (coupon[f] != null && !isTime(coupon[f])) add('couponDate', f);
  return out;
}

/**
 * Everything in the documents an order depends on that the rules cannot evaluate.
 * @param {{lines?:Array<{key:string, inv:object|null}>, zone?:object|null, coupon?:object|null}} p
 */
export function orderDocProblems({ lines = [], zone = null, coupon = null } = {}) {
  const out = [];
  for (const l of lines) out.push(...inventoryProblems(l.key, l.inv));
  out.push(...zoneProblems(zone));
  out.push(...couponProblems(coupon));
  return out;
}

/* ───────────────────────── what moved between two built orders ───────────────────────── */

const MONEY = ['subtotal', 'eligibleSubtotal', 'discount', 'shipping', 'tax', 'total'];
const LINE = ['unitPrice', 'regularPrice', 'qty'];

/**
 * Differences that change what the customer pays, between two results of buildOrder() for the same cart.
 * Empty array = the same money. Used to tell "prices / delivery charge really changed" from "the server refused for another reason".
 */
export function moneyDiff(a, b) {
  const out = [];
  if (!a || !b) return out;
  for (const f of MONEY) if (a.totals[f] !== b.totals[f]) out.push({ what: f, from: a.totals[f], to: b.totals[f] });
  for (const k of a.order.itemOrder) {
    const x = a.order.items[k];
    const y = b.order.items[k];
    if (!y) { out.push({ what: 'line', key: k }); continue; }
    for (const f of LINE) if (x[f] !== y[f]) out.push({ what: f, key: k, from: x[f], to: y[f] });
  }
  if (a.order.couponCode !== b.order.couponCode) out.push({ what: 'coupon', from: a.order.couponCode, to: b.order.couponCode });
  return out;
}

/** A stored `maxPerOrder` the way the rules read it: missing → the platform maximum, otherwise the stored value. */
export const maxPerOrderOf = (inv) => (inv && inv.maxPerOrder !== undefined ? inv.maxPerOrder : LIMITS.MAX_QTY_PER_LINE);
