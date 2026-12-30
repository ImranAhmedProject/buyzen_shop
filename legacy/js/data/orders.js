/*
 * Customer-side order operations.
 *
 *   quoteOrder({ uid, lines, zone, couponCode })    live totals for the checkout page (fresh inventory + coupon)
 *   placeOrder({ … })                               builds the atomic write set (shared/orderBuilder) and commits it
 *   listMyOrders() / getMyOrder(id) / listOrderEvents(id) / watchMyOrder(id, cb)
 *   cancelMyOrder(order, reason) / requestReturn(order, {lines, reason, details}) / resubmitPayment(order, {trxId, senderNumber})
 *
 * Prices, stock and coupons are NEVER taken from the cart or the page: every write re-reads the
 * inventory / coupon documents, and firestore.rules re-derive the same numbers before accepting the batch.
 */
import { getDocData, getDocDataSafe, listDocs, watchDoc } from './db.js';
import { commitAtomic } from './write.js';
import { settings } from './settings.js';
import { getAuthState, ensureProfile } from './auth.js';
import { auth } from '../core/firebase.js';
import { buildOrder, OrderBuildError } from '../shared/orderBuilder.js';
import { orderDocProblems, moneyDiff, maxPerOrderOf } from '../shared/orderDiagnosis.js';
import { computeTotals, effectivePrice } from '../shared/pricing.js';
import { makeOrderNumber, normalizeCouponCode, normalizePhone, normalizeTrxId } from '../shared/id.js';
import { normalizeOrder } from '../shared/orderModel.js';
import { planCustomerCancel, planCustomerReturn } from '../shared/orderFlow.js';
import { TS } from '../shared/ops.js';
import { APP, LIMITS, PATTERNS } from '../shared/constants.js';
import { AppError, isPermissionDenied, isNotFound, explainError } from '../core/errors.js';
import { registerBoth, t } from '../core/i18n.js';
import { serializeDoc } from './db.js';
import { money } from '../core/format.js';

registerBoth({
  'order.err.auth': ['Sign in to place an order.', 'অর্ডার করতে লগইন করুন।'],
  'order.err.empty': ['Your cart is empty.', 'আপনার কার্ট খালি।'],
  'order.err.too_many_lines': ['You can order at most {max} different items at a time.', 'একবারে সর্বোচ্চ {max}টি ভিন্ন পণ্য অর্ডার করা যায়।'],
  'order.err.zone': ['We do not deliver to this district yet.', 'এই জেলায় এখনও ডেলিভারি দেওয়া হচ্ছে না।'],
  'order.err.phone': ['Enter a valid Bangladeshi mobile number (01XXXXXXXXX).', 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন (০১XXXXXXXXX)।'],
  'order.err.unavailable': ['An item in your cart is no longer available. Please review your cart.', 'কার্টের একটি পণ্য আর পাওয়া যাচ্ছে না। কার্ট দেখে নিন।'],
  'order.err.qty': ['Quantity must be at least 1.', 'পরিমাণ কমপক্ষে ১ হতে হবে।'],
  'order.err.max_per_order': ['You asked for more than the per-order limit of an item. Lower the quantity.', 'একটি পণ্যের প্রতি অর্ডারের সীমার বেশি চেয়েছেন। পরিমাণ কমান।'],
  'order.err.stock': ['Not enough stock for an item. Lower the quantity or remove it.', 'একটি পণ্যের স্টক যথেষ্ট নেই। পরিমাণ কমান বা পণ্যটি সরান।'],
  'order.err.key': ['An item in your cart no longer matches the shop\'s catalogue. Remove it from the cart and add it again.', 'কার্টের একটি পণ্য দোকানের তালিকার সাথে আর মিলছে না। কার্ট থেকে সরিয়ে আবার যোগ করুন।'],
  'order.err.duplicate': ['The same item appears twice in your cart. Review your cart.', 'একই পণ্য কার্টে দুইবার আছে। কার্ট দেখে নিন।'],
  'order.err.coupon': ['This coupon cannot be applied to your order.', 'এই কুপন আপনার অর্ডারে প্রযোজ্য নয়।'],
  'order.err.trx': ['Enter the transaction ID from your payment message (6–20 letters or digits).', 'পেমেন্ট মেসেজের ট্রানজেকশন আইডি দিন (৬–২০টি অক্ষর/সংখ্যা)।'],
  'order.err.sender': ['Enter the mobile number you paid from.', 'যে নম্বর থেকে টাকা পাঠিয়েছেন সেটি দিন।'],
  'order.err.method': ['Choose a payment method.', 'পেমেন্ট পদ্ধতি বেছে নিন।'],
  // Shown ONLY when a fresh read proves that a price, the delivery charge, the stock or the coupon really moved.
  'order.err.changed': ['Prices or stock changed while you were checking out. We refreshed them — please review and confirm again.', 'চেকআউটের সময় দাম বা স্টক বদলে গেছে। আমরা হালনাগাদ করেছি — দেখে আবার নিশ্চিত করুন।'],
  'order.err.cooldown': ['Please wait a few seconds before placing another order.', 'আরেকটি অর্ডারের আগে কয়েক সেকেন্ড অপেক্ষা করুন।'],
  'order.err.restricted': ['Online ordering is not available for this account. Please contact support.', 'এই অ্যাকাউন্টে অনলাইন অর্ডার বন্ধ আছে। সাপোর্টে যোগাযোগ করুন।'],
  'order.err.trxUsed': ['This transaction ID was not accepted — it is probably already attached to another order. Check the TrxID in your payment message.', 'এই ট্রানজেকশন আইডি গ্রহণ করা যায়নি — সম্ভবত এটি আগেই অন্য অর্ডারে ব্যবহার হয়েছে। পেমেন্ট মেসেজের TrxID আবার দেখুন।'],
  'order.err.profile': ['Your account is not fully set up, so the order could not be saved. Sign out, sign in again and retry. If it keeps happening, contact the shop.', 'আপনার অ্যাকাউন্ট পুরোপুরি প্রস্তুত নয়, তাই অর্ডার সংরক্ষণ হয়নি। লগআউট করে আবার লগইন করে চেষ্টা করুন। সমস্যা থাকলে দোকানে যোগাযোগ করুন।'],
  'order.err.profileFixed': ['We repaired your account record. Please press "Place order" once more.', 'আপনার অ্যাকাউন্টের তথ্য আমরা ঠিক করে দিয়েছি। অনুগ্রহ করে আরেকবার "অর্ডার করুন" চাপুন।'],
  'order.err.data': ['This order cannot be placed online right now because of a problem in the shop\'s own product or delivery data. Please contact the shop — it is a quick fix on their side.', 'দোকানের নিজস্ব পণ্য বা ডেলিভারির তথ্যে সমস্যা থাকায় এখন অনলাইনে এই অর্ডার নেওয়া যাচ্ছে না। দোকানে যোগাযোগ করুন — তাদের দিক থেকে এটি দ্রুত ঠিক করা যায়।'],
  'order.err.rules': ['The shop\'s ordering system is being updated and is not ready yet. Nothing was charged. Please try again a little later or contact the shop.', 'দোকানের অর্ডার সিস্টেম হালনাগাদ চলছে, এখনও প্রস্তুত নয়। কোনো টাকা কাটা হয়নি। একটু পরে আবার চেষ্টা করুন বা দোকানে যোগাযোগ করুন।'],
  'order.err.clock': ['The date or time on your device looks wrong (about {min} min off), so prices could not be confirmed. Turn on automatic date & time and try again.', 'আপনার ডিভাইসের তারিখ বা সময় ভুল মনে হচ্ছে (প্রায় {min} মিনিটের পার্থক্য), তাই দাম নিশ্চিত করা যায়নি। অটোমেটিক তারিখ-সময় চালু করে আবার চেষ্টা করুন।'],
  'order.err.rejected': ['The server did not accept this order and we could not find out why. Nothing was charged. Please try again; if it keeps happening, contact the shop and quote the code below.', 'সার্ভার এই অর্ডারটি গ্রহণ করেনি, কারণ আমরা বের করতে পারিনি। কোনো টাকা কাটা হয়নি। আবার চেষ্টা করুন; সমস্যা থাকলে নিচের কোডসহ দোকানে জানান।'],
  /* technical lines (shown under "Technical details"): what is wrong with which document, and how the shop fixes it */
  'diag.price': ['missing, negative or not a number', 'নেই, ঋণাত্মক বা সংখ্যা নয়'],
  'diag.salePrice': ['not a number', 'সংখ্যা নয়'],
  'diag.saleDate': ['not a date while a sale price is set', 'সেল প্রাইস থাকা অবস্থায় এটি তারিখ নয়'],
  'diag.productId': ['missing or not text', 'নেই বা লেখা (টেক্সট) নয়'],
  'diag.variantId': ['must be text', 'লেখা (টেক্সট) হতে হবে'],
  'diag.key': ['the document id does not equal productId (and __variantId)', 'ডকুমেন্টের আইডি productId (ও __variantId)-এর সমান নয়'],
  'diag.categoryId': ['must be text of at most 60 characters', 'সর্বোচ্চ ৬০ অক্ষরের লেখা হতে হবে'],
  'diag.maxPerOrder': ['not a number', 'সংখ্যা নয়'],
  'diag.reserved': ['not a number', 'সংখ্যা নয়'],
  'diag.stock': ['not a number', 'সংখ্যা নয়'],
  'diag.zoneActive': ['missing — set it to true (an absent flag does not count as "on")', 'নেই — true করে দিন (ফাঁকা থাকলে "চালু" ধরা হয় না)'],
  'diag.zoneName': ['missing', 'নেই'],
  'diag.zoneDistricts': ['not a list of districts', 'জেলার তালিকা নয়'],
  'diag.zoneFee': ['missing or not a number', 'নেই বা সংখ্যা নয়'],
  'diag.zoneFreeOver': ['not a number', 'সংখ্যা নয়'],
  'diag.couponType': ['missing', 'নেই'],
  'diag.couponValue': ['missing or not a number', 'নেই বা সংখ্যা নয়'],
  'diag.couponMaxDiscount': ['not a number', 'সংখ্যা নয়'],
  'diag.couponAppliesTo': ['missing', 'নেই'],
  'diag.couponProducts': ['not a list', 'তালিকা নয়'],
  'diag.couponCategories': ['not a list', 'তালিকা নয়'],
  'diag.couponUsedCount': ['missing or not a number — set it to 0', 'নেই বা সংখ্যা নয় — ০ দিন'],
  'diag.couponUsageLimit': ['not a number', 'সংখ্যা নয়'],
  'diag.couponPerCustomer': ['not a number', 'সংখ্যা নয়'],
  'diag.couponMinOrder': ['not a number', 'সংখ্যা নয়'],
  'diag.couponCustomers': ['not a list', 'তালিকা নয়'],
  'diag.couponDate': ['not a date', 'তারিখ নয়'],
  'diag.fix.inventory': ['Fix: Admin → Products → open the product and save it again, or correct the field in Firebase → Firestore → inventory.', 'সমাধান: অ্যাডমিন → প্রোডাক্টস → পণ্যটি খুলে আবার সেভ করুন, অথবা Firebase → Firestore → inventory-তে ঘরটি ঠিক করুন।'],
  'diag.fix.zone': ['Fix: Admin → Shipping → open the zone and save it again (switch it on if it is off).', 'সমাধান: অ্যাডমিন → শিপিং → জোনটি খুলে আবার সেভ করুন (বন্ধ থাকলে চালু করুন)।'],
  'diag.fix.coupon': ['Fix: Admin → Coupons → open the coupon and save it again, or correct the field in Firebase → Firestore → coupons.', 'সমাধান: অ্যাডমিন → কুপন → কুপনটি খুলে আবার সেভ করুন, অথবা Firebase → Firestore → coupons-এ ঘরটি ঠিক করুন।'],
  'diag.rules': ['Firestore rules in Firebase are older than this site (it needs rules revision {n}). Publish the file firestore.rules from the project: Firebase console → Firestore Database → Rules → paste → Publish.', 'Firebase-এ থাকা Firestore rules এই সাইটের চেয়ে পুরনো (এটির rules revision {n} দরকার)। প্রজেক্টের firestore.rules ফাইলটি Publish করুন: Firebase console → Firestore Database → Rules → পেস্ট → Publish।'],
  'diag.checked': ['Checked: rules revision {n} accepted · account record ok · shop data ok · prices unchanged', 'যাচাই হয়েছে: rules revision {n} গৃহীত · অ্যাকাউন্ট রেকর্ড ঠিক · দোকানের তথ্য ঠিক · দাম অপরিবর্তিত'],
  'diag.unknown': ['Everything we can check from the browser looks right, so the refusal comes from the rules themselves (for example a copy in Firebase that differs from this version, or the limit on how much a rule may evaluate).', 'ব্রাউজার থেকে যা যাচাই করা যায় সবই ঠিক আছে, তাই আপত্তিটা rules-এর ভেতর থেকেই আসছে (যেমন Firebase-এ থাকা কপি এই সংস্করণের সাথে না মেলা, বা একটি rule কতটুকু হিসাব করতে পারে তার সীমা)।'],
  'coupon.not_found': ['That coupon code does not exist.', 'এই কুপন কোডটি নেই।'],
  'coupon.inactive': ['This coupon is not active.', 'এই কুপনটি সক্রিয় নয়।'],
  'coupon.not_started': ['This coupon is not valid yet.', 'এই কুপনটি এখনও চালু হয়নি।'],
  'coupon.expired': ['This coupon has expired.', 'এই কুপনের মেয়াদ শেষ।'],
  'coupon.min_order': ['Spend at least {min} to use this coupon.', 'এই কুপন ব্যবহারে কমপক্ষে {min} কেনাকাটা করতে হবে।'],
  'coupon.customer_only': ['This coupon is not available for your account.', 'এই কুপনটি আপনার অ্যাকাউন্টের জন্য নয়।'],
  'coupon.usage_limit': ['This coupon has reached its usage limit.', 'এই কুপনের ব্যবহারের সীমা শেষ।'],
  'coupon.per_customer_limit': ['You have already used this coupon.', 'আপনি এই কুপন আগেই ব্যবহার করেছেন।'],
  'coupon.no_eligible_items': ['No item in your cart is eligible for this coupon.', 'আপনার কার্টের কোনো পণ্য এই কুপনের আওতায় পড়ে না।'],
  'coupon.signin': ['Sign in to use a coupon.', 'কুপন ব্যবহার করতে লগইন করুন।'],
});

export function couponMessage(reason, extra = {}) {
  const key = `coupon.${reason}`;
  return t(key, { min: extra.min !== undefined ? money(extra.min) : '' }, t('order.err.coupon'));
}

/* ───────────────────────── fresh data for a quote / order ───────────────────────── */

/**
 * Everything a price depends on, read from the server right now: the inventory documents of the cart, the coupon (+ this customer's usage
 * counter) and the shipping zone. The zone is read here too because the storefront's zone list is cached for minutes: a delivery charge that
 * changed since then would make the rules refuse an order the page had priced with the old charge.
 */
async function loadFresh({ uid, lines, couponCode, zoneId }) {
  const keys = lines.map((l) => l.key);
  const [invDocs, zone] = await Promise.all([
    Promise.all(keys.map((k) => getDocDataSafe(`inventory/${k}`))),
    zoneId ? getDocDataSafe(`shippingZones/${zoneId}`) : null,
  ]);
  const invByKey = {};
  keys.forEach((k, i) => { if (invDocs[i]) { const { id, ...rest } = invDocs[i]; invByKey[k] = rest; } });
  let coupon = null; let usageCount = null;
  const code = normalizeCouponCode(couponCode);
  if (code && PATTERNS.couponCode.test(code) && uid) {
    coupon = await getDocDataSafe(`coupons/${code}`);
    if (coupon) {
      const u = await getDocDataSafe(`couponUsage/${code}__${uid}`);
      usageCount = u ? u.count || 0 : null;
    }
  }
  return { invByKey, coupon, usageCount, code, zone };
}

const problemInput = (lines, fresh, zone) => ({
  lines: lines.map((l) => ({ key: l.key, inv: fresh.invByKey[l.key] })),
  zone,
  coupon: fresh.coupon ? { ...fresh.coupon, code: fresh.code } : null,
});

/**
 * Totals for the checkout page. Never throws for business problems; returns { ok, issues, totals, coupon, zone, problems }.
 * `zone` in the result is the zone as the server has it right now (the page adopts it when its cached copy was stale).
 * `problems` is non-empty only when a document is so broken that no total can be computed — the page then says so instead of showing ৳NaN.
 * @param {{uid:string, lines:Array<{key,qty,name?}>, zone:object|null, couponCode?:string}} p
 */
export async function quoteOrder({ uid, lines, zone, couponCode = '' }) {
  const fresh = await loadFresh({ uid, lines, couponCode, zoneId: zone && zone.id });
  const liveZone = zone ? (fresh.zone || zone) : null;                  // the server's copy; the page's own copy only when the read found nothing
  const nowMs = Date.now();
  const issues = [];
  const priced = [];
  for (const l of lines) {
    const inv = fresh.invByKey[l.key];
    if (!inv || inv.active !== true) { issues.push({ key: l.key, code: 'unavailable' }); continue; }
    if (inv.track === true && inv.allowBackorder !== true && (inv.reserved || 0) + l.qty > (inv.stock || 0)) issues.push({ key: l.key, code: 'stock', available: Math.max(0, (inv.stock || 0) - (inv.reserved || 0)) });
    if (l.qty > maxPerOrderOf(inv) || l.qty > LIMITS.MAX_QTY_PER_LINE) issues.push({ key: l.key, code: 'max_per_order', max: Math.min(maxPerOrderOf(inv), LIMITS.MAX_QTY_PER_LINE) });
    priced.push({ key: l.key, productId: inv.productId, categoryId: inv.categoryId || '', unitPrice: effectivePrice(inv, nowMs), regularPrice: inv.price, qty: l.qty });
  }
  if (!liveZone) return { ok: false, issues, totals: null, coupon: { ok: false, reason: 'none' }, invByKey: fresh.invByKey, zone: null, problems: [] };
  const calc = computeTotals({ lines: priced, coupon: fresh.coupon ? { ...fresh.coupon, code: fresh.code } : null, zone: liveZone, nowMs, uid, usedByUser: fresh.usageCount || 0 });
  if (!Object.values(calc.totals).every(Number.isFinite)) {
    const problems = orderDocProblems(problemInput(lines, fresh, liveZone));
    return { ok: false, issues, totals: null, coupon: calc.coupon, invByKey: fresh.invByKey, zone: liveZone, problems, error: problems.length ? t('order.err.data') : undefined, details: problems.length ? dataLines(problems, `quote · v${APP.version} · rules r${APP.rulesRevision} · ${new Date().toISOString()}`) : undefined };
  }
  let couponState = calc.coupon;
  if (couponCode && !fresh.coupon) couponState = { ok: false, reason: 'not_found' };
  return { ok: issues.length === 0 && (!couponCode || couponState.ok), issues, totals: calc.totals, coupon: couponState, lines: calc.lines, invByKey: fresh.invByKey, zone: liveZone, problems: [] };
}

/* ───────────────────────── place order ───────────────────────── */

/** "CK-RULES" — a short reference the shop owner can be sent in a screenshot. */
const ref = (code) => `CK-${String(code).toUpperCase()}`;

/** One technical line per problem: where it is and what is wrong. */
function problemLine(p) { return `${p.doc} → ${p.field}: ${t(`diag.${p.code}`)}`; }

function fixHints(problems) {
  const kinds = new Set(problems.map((p) => p.doc.split('/')[0]));
  return [...kinds].map((k) => (k === 'shippingZones' ? t('diag.fix.zone') : k === 'coupons' ? t('diag.fix.coupon') : t('diag.fix.inventory')));
}

/** An answer, not a crash: the shop's own data cannot be digested by the rules. `details` is what the checkout shows under "Technical details". */
const dataLines = (problems, meta) => [ref('data'), ...problems.slice(0, 10).map(problemLine), ...(problems.length > 10 ? [`… +${problems.length - 10}`] : []), ...fixHints(problems), meta];

function dataError(problems, meta, extra = {}) {
  console.warn('[checkout] shop data problem', problems);
  return new AppError('data', t('order.err.data'), { details: dataLines(problems, meta), problems, ...extra });
}

const metaLine = (orderNumber) => `${orderNumber} · v${APP.version} · rules r${APP.rulesRevision} · ${new Date().toISOString()}`;

/**
 * Re-read everything a price depends on and build the order from it. Throws an AppError for anything the customer can act on
 * (stock, coupon, delivery area …) and for shop data from which no total can be computed.
 */
async function prepare(i, orderNumber, nowMs = Date.now()) {
  const fresh = await loadFresh({ uid: i.uid, lines: i.lines, couponCode: i.couponCode, zoneId: i.zone && i.zone.id });
  if (i.couponCode && !fresh.coupon) throw new AppError('coupon', couponMessage('not_found'), { reason: 'not_found' });
  const zone = fresh.zone || null;
  let built;
  try {
    built = buildOrder({
      uid: i.uid, orderNumber, nowMs, customer: i.customer, address: i.address, zone,
      lines: i.lines.map((l) => ({ key: l.key, inv: fresh.invByKey[l.key], qty: l.qty, name: l.name, variantLabel: l.variantLabel, image: l.image, sku: l.sku })),
      coupon: fresh.coupon ? { ...fresh.coupon, code: fresh.code } : null, couponUsageCount: fresh.usageCount,
      payment: i.payment, note: i.note,
    });
  } catch (e) {
    // Customer-fixable refusals (stock, coupon, address, phone …) go to the customer as they are; a builder crash or a key that does not fit
    // the product usually means a shop document is malformed, so name it.
    const dataCaused = !(e instanceof OrderBuildError) || e.code === 'key';
    const problems = dataCaused ? orderDocProblems(problemInput(i.lines, fresh, zone)) : [];
    if (problems.length) throw dataError(problems, metaLine(orderNumber));
    throw translateBuildError(e);
  }
  if (!Object.values(built.totals).every(Number.isFinite)) throw dataError(orderDocProblems(problemInput(i.lines, fresh, zone)), metaLine(orderNumber));
  return { built, fresh, zone };
}

/**
 * @param {object} i
 * @param {string} i.uid
 * @param {{name,phone,email?}} i.customer
 * @param {object} i.address     { name, phone, district, upazila?, area?, postalCode?, line1, notes? }
 * @param {object} i.zone        shipping zone (zoneForDistrict result) — only its id is used; the zone is read again from the server
 * @param {Array<{key,qty,name,variantLabel?,image?,sku?}>} i.lines
 * @param {string} [i.couponCode]
 * @param {string} [i.orderNumber]   reuse the number of an earlier attempt (retry after a lost response)
 * @param {number} [i.expectTotal]   the total the customer was shown; a different fresh total aborts with code "changed"
 *                                   Errors thrown after the batch was sent carry `attempted: true` (the order may still have been written).
 * @param {{method:'cod'|'bkash'|'nagad', trxId?:string, senderNumber?:string}} i.payment
 * @param {string} [i.note]
 * @returns {Promise<{orderNumber:string, totals:object, order:object}>}
 */
export async function placeOrder(i) {
  // A caller that retries after a lost response passes the same order number, so one click can never become two orders.
  const orderNumber = i.orderNumber && PATTERNS.orderNumber.test(i.orderNumber) ? i.orderNumber : makeOrderNumber(settings().orderPrefix || 'SV');
  await ensureCustomerRecord(i.uid, orderNumber);
  const { built } = await prepare(i, orderNumber);
  // Never charge a total the customer has not seen: if prices, stock-based sale windows, the delivery charge or the coupon moved since the last quote, stop and let them re-confirm.
  if (i.expectTotal != null && built.totals.total !== i.expectTotal) throw new AppError('changed', t('order.err.changed'), { refresh: true, refreshZones: true });
  try {
    await commitAtomic(built.ops);
  } catch (e) { throw await explainCommitFailure(e, i, { built, orderNumber }); }
  return { orderNumber, totals: built.totals, order: built.order };
}

function translateBuildError(e) {
  if (!(e instanceof OrderBuildError)) return e;
  const key = `order.err.${e.code}`;
  const msg = e.code === 'coupon' ? couponMessage(e.reason, { min: e.min }) : t(key, { max: e.max ?? '', n: e.available ?? '' }, e.message);
  return new AppError(e.code, msg, { key: e.key, reason: e.reason, available: e.available, max: e.max });
}

/* ───────────────────────── why was the order refused? ───────────────────────── */

/**
 * The customer's own record users/{uid} is part of every order batch (it carries the 15 s cooldown and the "restricted" flag), and the rules
 * cannot update a record that does not exist. It is normally created at sign-in; when that failed silently, create it now instead of letting
 * the whole order bounce.
 */
async function ensureCustomerRecord(uid, orderNumber) {
  const state = getAuthState();
  if (state.profile) return;                                   // read or created when the customer signed in
  const u = auth.currentUser;
  if (!u || u.uid !== uid) return;                             // not ours to repair — the rules will answer
  try { state.profile = await ensureProfile(u); } catch (e) {
    if (isPermissionDenied(e)) {
      const probe = await probeRules(uid);
      if (probe.outdated) throw rulesError(orderNumber);
    }
    throw new AppError('profile', t('order.err.profile'), { details: [ref('profile'), `users/${uid}: ${e.code || e.message}`, metaLine(orderNumber)] });
  }
}

function rulesError(orderNumber, extra = {}) {
  return new AppError('rules', t('order.err.rules'), { ...extra, details: [ref('rules'), t('diag.rules', { n: APP.rulesRevision }), metaLine(orderNumber)] });
}

/**
 * Do the rules in Firebase know this version of the site? The rules accept diagnostics/{uid} only when the revision the site asks for is
 * not newer than the revision of the rules (see firestore.rules). Older rules — or none — refuse the write, which is proof that the deployed
 * rules are out of date. The same round trip tells us the server's clock.
 *   → { ok: true, skewMs } | { outdated: true } | { ok: null } (could not tell — offline, quota …)
 */
async function probeRules(uid) {
  const t0 = Date.now();
  try {
    await commitAtomic([{ op: 'set', path: `diagnostics/${uid}`, data: { rules: APP.rulesRevision, at: TS } }]);
  } catch (e) { return isPermissionDenied(e) ? { ok: false, outdated: true } : { ok: null }; }
  let skewMs = null;
  try {
    const d = await getDocDataSafe(`diagnostics/${uid}`);
    if (d && d.at && typeof d.at.toMillis === 'function') skewMs = d.at.toMillis() - Math.round((t0 + Date.now()) / 2);
  } catch { /* the clock check is optional */ }
  return { ok: true, skewMs };
}

/**
 * A rejected batch (permission-denied) after the order was just built from fresh prices is NOT automatically "prices changed".
 * Firestore never says which rule said no, so this walks the possible causes from the most to the least specific, each one proven by a read:
 *   1. the customer's record is restricted or in its 15 s cooldown                                    → restricted / cooldown
 *   2. the deployed rules are older than this site (a write the new rules accept is refused), or the
 *      customer's record is missing and cannot be repaired                                            → rules / profile
 *   3. a shop document has a field the rules cannot digest                                            → data
 *   4. a fresh rebuild gives a different price / delivery charge / stock / coupon                      → changed (or the specific refusal)
 *   5. the device clock is far from the server's (sale windows and coupon dates are judged by the server) → clock
 *   6. a bKash / Nagad TrxID that is probably attached to another order                               → trx_used
 *   7. none of the above                                                                              → rejected (with everything that was ruled out)
 * Customers cannot read paymentTrx (that would let anyone probe other people's payments), so (6) is inferred — and only after (1)–(5).
 */
async function explainCommitFailure(e, i, ctx) {
  const attempted = { attempted: true };                       // the batch may or may not have reached the server
  // "permission denied" is what the rules say; "not found" is what an update of a record that does not exist (users/{uid}) says — both need the same detective work
  if (!isPermissionDenied(e) && !isNotFound(e)) return new AppError(e.code || 'commit', explainError(e), attempted);
  const { orderNumber } = ctx;
  const meta = metaLine(orderNumber);
  const answer = (code, message, { lines = [], ...extra } = {}) => new AppError(code, message, { ...attempted, ...extra, details: [ref(code), ...lines, meta] });

  // 0 — a session that ended (token expired, signed out in another tab) is refused by every rule, including the probe below
  if (!auth.currentUser || auth.currentUser.uid !== i.uid) return answer('auth', t('order.err.auth'));

  // 1 — the customer's own record: restricted / cooldown are certain answers, a missing record is repaired below
  let profile = null; let profileRead = 'ok';                  // 'ok' (found or really missing) | 'denied' | 'failed'
  try { profile = await getDocData(`users/${i.uid}`); } catch (err) { profileRead = isPermissionDenied(err) ? 'denied' : 'failed'; }  // reading one's own record refused → the rules are the problem
  if (profile && profile.restricted === true) return answer('restricted', t('order.err.restricted'));
  const last = profile && profile.lastOrderAt && profile.lastOrderAt.toMillis ? profile.lastOrderAt.toMillis() : 0;
  if (last && Date.now() - last < (LIMITS.ORDER_COOLDOWN_SECONDS + 1) * 1000) return answer('cooldown', t('order.err.cooldown'));

  // 2 — the rules themselves: a write the newest rules accept is refused → what is deployed in Firebase is older than this site
  const probe = await probeRules(i.uid);
  if (probe.outdated) return rulesError(orderNumber, attempted);
  if (!profile && profileRead === 'ok') {                      // really missing (not merely unreadable)
    try { getAuthState().profile = await ensureProfile(auth.currentUser); return answer('profile_fixed', t('order.err.profileFixed'), { retry: true, lines: [`users/${i.uid}: created`] }); } catch { /* fall through */ }
    return answer('profile', t('order.err.profile'), { lines: [`users/${i.uid}: missing and could not be created`] });
  }

  // 3 + 4 — read everything again and build the same order from it
  let again;
  try { again = await prepare(i, orderNumber); } catch (err) {
    if (err instanceof AppError) return Object.assign(err, attempted);
    return new AppError(err.code || 'commit', explainError(err), attempted);
  }
  const problems = orderDocProblems(problemInput(i.lines, again.fresh, again.zone));
  if (problems.length) return dataError(problems, meta, attempted);
  const moved = moneyDiff(ctx.built, again.built);
  if (moved.length) return answer('changed', t('order.err.changed'), { refresh: true, refreshZones: true, lines: moved.map((m) => `${m.key || ''} ${m.what}: ${m.from ?? ''} → ${m.to ?? ''}`.trim()) });

  // 5 — the device clock
  if (probe.skewMs != null && Math.abs(probe.skewMs) > 90000) {
    let other = null;
    try { other = (await prepare(i, orderNumber, Date.now() + probe.skewMs)).built; } catch { /* a refusal here is not about the clock */ }
    if (other && moneyDiff(ctx.built, other).length) {
      return answer('clock', t('order.err.clock', { min: Math.max(1, Math.round(Math.abs(probe.skewMs) / 60000)) }), { lines: [`clock skew ${Math.round(probe.skewMs / 1000)} s`] });
    }
  }

  // 6 — the transaction id of a manual payment
  if (i.payment && i.payment.trxId) return answer('trx_used', t('order.err.trxUsed'), { lines: ['inferred: rules, account record, shop data, prices and clock all checked out'] });

  // 7 — nothing we can see explains it
  const checked = probe.ok === true ? t('diag.checked', { n: APP.rulesRevision }) : '';
  return answer('rejected', t('order.err.rejected'), { lines: [t('diag.unknown'), checked, probe.skewMs != null ? `clock skew ${Math.round(probe.skewMs / 1000)} s` : ''].filter(Boolean) });
}

/* ───────────────────────── my orders ───────────────────────── */

export async function listMyOrders(uid, { limit = 100 } = {}) {
  // No orderBy on purpose: legacy orders have no createdAt, and a plain equality query needs no composite index.
  const { docs } = await listDocs('orders', { where: [['userId', '==', uid]], limit });
  return docs.map((d) => { const { id, ...rest } = d; return normalizeOrder(id, rest); })
    .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
}
export async function getMyOrder(id) {
  const d = await getDocDataSafe(`orders/${id}`);
  if (!d) return null;
  const { id: _id, ...rest } = d;
  return normalizeOrder(id, rest);
}
export function watchMyOrder(id, cb, onError) {
  return watchDoc(`orders/${id}`, (d) => { if (!d) return cb(null); const { id: _i, ...rest } = d; cb(normalizeOrder(id, rest)); }, onError);
}
/** Customer-visible timeline entries (oldest first). */
export async function listOrderEvents(orderId, uid) {
  const { docs } = await listDocs(`orders/${orderId}/events`, { where: [['userId', '==', uid], ['visibility', '==', 'customer']] });
  return docs.map(serializeDoc).sort((a, b) => (a.createdAt?.ms || 0) - (b.createdAt?.ms || 0));
}

async function freshInventoryFor(order) {
  const entries = await Promise.all(order.items.map(async (l) => [l.key, await getDocDataSafe(`inventory/${l.key}`)]));
  const invByKey = {};
  for (const [k, d] of entries) if (d) { const { id, ...rest } = d; invByKey[k] = rest; }
  return invByKey;
}

export async function cancelMyOrder(order, uid, reason = '') {
  const invByKey = await freshInventoryFor(order);
  const plan = planCustomerCancel({ order, uid, reason, invByKey });
  if (!plan.ok) throw new AppError(plan.error, plan.message);
  try { await commitAtomic(plan.ops); } catch (e) { throw new AppError(e.code || 'commit', explainError(e)); }
}

/** Days after delivery during which a return can be requested (settings → checkout.returnWindowDays, default 7). The window is enforced here and in the UI, not by the rules. */
export const returnWindowDays = () => Math.max(1, Number((settings().checkout || {}).returnWindowDays) || 7);

export async function requestReturn(order, uid, { lines, reason, details = '' }) {
  const plan = planCustomerReturn({ order, uid, lines, reason, details, nowMs: Date.now(), windowDays: returnWindowDays() });
  if (!plan.ok) throw new AppError(plan.error, plan.message);
  try { await commitAtomic(plan.ops); } catch (e) { throw new AppError(e.code || 'commit', explainError(e)); }
}

/** After staff mark a manual payment "failed", the customer can submit a corrected TrxID. */
export async function resubmitPayment(order, uid, { trxId, senderNumber }) {
  const trx = normalizeTrxId(trxId);
  const sender = normalizePhone(senderNumber);
  if (!PATTERNS.trxId.test(trx)) throw new AppError('trx', t('order.err.trx'));
  if (!sender) throw new AppError('sender', t('order.err.sender'));
  if (order.payment.method === 'cod' || order.payment.status !== 'failed' || order.status !== 'pending') throw new AppError('state', t('common.error'));
  const ops = [
    { op: 'update', path: `orders/${order.id}`, data: { payment: { method: order.payment.method, status: 'awaiting_verification', trxId: trx, senderNumber: sender, amountDue: order.payment.amountDue }, updatedAt: TS } },
    { op: 'set', path: `paymentTrx/${trx}`, data: { orderId: order.id, userId: uid, method: order.payment.method, createdAt: TS } },
  ];
  try { await commitAtomic(ops); } catch (e) {
    if (isPermissionDenied(e)) throw new AppError('trx_used', t('order.err.trxUsed'));
    throw new AppError(e.code || 'commit', explainError(e));
  }
}
