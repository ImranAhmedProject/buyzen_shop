# BuyZen audit (ShopVerse 2.0.1)

## Architecture
Static HTML/CSS/vanilla ES modules, no build step. Client SDK talks to Firestore directly; firestore.rules is the only server-side enforcement. Layers: js/core, js/shared (pure business logic), js/data, js/store, js/admin. PWA; Vercel config.

## Verified baseline (run for this audit)
- npm test: 567/567 pass (unit + rules scenarios on the project's OWN rules interpreter, not the Emulator)
- npm run check: syntax and imports clean
- Not run: e2e, Emulator, real Firebase

## Security gaps
1. reporting has orders.read, so it can read customer name/phone/address. Remove only after server-side reports exist (the current report page reads orders in the browser).
2. Rules do not require an audit entry with a staff change.
3. CSP is Report-Only.
4. Any signed-in user can get a coupon by code.
5. Public create on newsletter and supportTickets has no rate limit shown in the data model.
6. storage.rules has no tests.

## Limitations (from docs/STATUS.md)
No payment gateway; 5 lines per order (rules access limit); the rules expression budget is only estimated; customer cancel does not return coupon usage; return window is not enforced in rules; the live checkout refusal reported earlier has no proven cause.

## Migration risks
- Old and new apps share one database: keep rules backward compatible until cutover.
- Admin SDK bypasses rules: every check rules do today must be re-implemented and tested on the server.
- Legacy orders/products need the normalizeOrder/normalizeProduct adapters.
- No composite indexes today; server queries will need them.
- Admin hash URLs change; add redirects.
- Order-number prefix: check these rules lines before changing it:
```

```

## Permission matrix
| Permission | super_admin | store_admin | product_manager | order_manager | inventory_manager | customer_support | reporting |
|---|---|---|---|---|---|---|---|
| products.read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| products.write | ✓ | ✓ | ✓ | — | — | — | — |
| products.delete | ✓ | ✓ | ✓ | — | — | — | — |
| costs.read | ✓ | ✓ | ✓ | — | ✓ | — | — |
| categories.write | ✓ | ✓ | ✓ | — | — | — | — |
| brands.write | ✓ | ✓ | ✓ | — | — | — | — |
| inventory.read | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ |
| inventory.adjust | ✓ | ✓ | — | — | ✓ | — | — |
| orders.read | ✓ | ✓ | — | ✓ | — | ✓ | ✓ |
| orders.update | ✓ | ✓ | — | ✓ | — | — | — |
| orders.cancel | ✓ | ✓ | — | ✓ | — | — | — |
| orders.refund | ✓ | ✓ | — | — | — | — | — |
| payments.verify | ✓ | ✓ | — | ✓ | — | — | — |
| customers.read | ✓ | ✓ | — | ✓ | — | ✓ | — |
| customers.write | ✓ | ✓ | — | — | — | — | — |
| coupons.read | ✓ | ✓ | ✓ | ✓ | — | — | — |
| coupons.write | ✓ | ✓ | — | — | — | — | — |
| shipping.write | ✓ | ✓ | — | ✓ | — | — | — |
| content.write | ✓ | ✓ | ✓ | — | — | — | — |
| reviews.moderate | ✓ | ✓ | ✓ | — | — | ✓ | — |
| support.read | ✓ | ✓ | — | ✓ | — | ✓ | — |
| support.reply | ✓ | ✓ | — | — | — | ✓ | — |
| reports.read | ✓ | ✓ | — | — | — | — | ✓ |
| reports.export | ✓ | ✓ | — | — | — | — | ✓ |
| settings.read | ✓ | ✓ | — | — | — | — | — |
| settings.write | ✓ | ✓ | — | — | — | — | — |
| audit.read | ✓ | ✓ | — | — | — | — | — |
| mail.send | ✓ | ✓ | — | ✓ | — | ✓ | — |
| staff.manage | ✓ | — | — | — | — | — | — |
| migrate.run | ✓ | — | — | — | — | — | — |

## Rule paths
```
41:  match /databases/{database}/documents {
135:    match /staff/{uid} {
145:    match /auditLogs/{id} {
160:    match /activity_logs/{id} {
167:    match /settings/public {
171:    match /settings/private {
176:    match /meta/catalog {
181:    match /content/home {
202:    match /pages/{slug} {
208:    match /shippingZones/{zid} {
215:    match /categories/{cid} {
220:    match /brands/{bid} {
226:    match /products/{pid} {
251:    match /productPrivate/{pid} {
255:    match /slugIndex/{s} {
259:    match /skuIndex/{s} {
269:    match /inventory/{key} {
355:    match /inventoryMovements/{id} {
360:    match /suppliers/{id} {
364:    match /purchases/{id} {
372:    match /coupons/{code} {
407:    match /couponUsage/{usageId} {
437:    match /paymentTrx/{trxId} {
454:    match /users/{uid} {
485:      match /addresses/{aid} {
492:      match /wishlist/{pid} {
498:      match /cart/{cid} {
504:      match /notifications/{nid} {
511:    match /userPrivate/{uid} {
517:      match /notes/{nid} {
537:    match /diagnostics/{uid} {
548:    match /orders/{orderId} {
707:      match /events/{eid} {
715:    match /orderPrivate/{oid} {
722:    match /returns/{rid} {
741:    match /refunds/{fid} {
751:    match /reviews/{rid} {
792:      match /votes/{vid} {
800:    match /reviewReports/{id} {
813:    match /supportTickets/{tid} {
836:      match /messages/{mid} {
852:    match /newsletter/{emailKey} {
861:    match /mail/{id} {
```

## Storage / image references
```
js/admin/data/taxonomy.js: 1
js/admin/lib/images.js: 6
js/admin/pages/taxonomy.js: 8
js/core/firebase.js: 2
js/shared/productFlow.js: 1
js/shared/taxonomyFlow.js: 14
```

## Old brand references (matches per file)
```
./.firebaserc: 1
./README.md: 1
./admin/index.html: 1
./admin/manifest.webmanifest: 2
./admin/next/index.html: 1
./css/tokens.css: 1
./firestore.rules: 1
./index.html: 4
./js/admin/app.js: 2
./js/admin/pages/setup.js: 1
./js/config/firebase-config.js: 4
./js/core/dom.js: 1
./js/core/print.js: 1
./js/shared/constants.js: 3
./js/shared/migration.js: 6
./manifest.webmanifest: 3
./offline.html: 1
./package.json: 1
./review.html: 2
./storage.rules: 1
./sw.js: 1
./tools/dev-server.mjs: 1
```

## Tests
```
tests/e2e/fixtures.mjs
tests/e2e/flows.mjs
tests/e2e/flows/account.mjs
tests/e2e/flows/admin-audit.mjs
tests/e2e/flows/admin-content.mjs
tests/e2e/flows/admin-coupons.mjs
tests/e2e/flows/admin-customers.mjs
tests/e2e/flows/admin-inventory.mjs
tests/e2e/flows/admin-orders.mjs
tests/e2e/flows/admin-products.mjs
tests/e2e/flows/admin-reports.mjs
tests/e2e/flows/admin-reviews.mjs
tests/e2e/flows/admin-settings.mjs
tests/e2e/flows/admin-setup.mjs
tests/e2e/flows/admin-shipping.mjs
tests/e2e/flows/admin-staff.mjs
tests/e2e/flows/admin-support.mjs
tests/e2e/flows/admin-taxonomy.mjs
tests/e2e/flows/checkoutDiagnosis.mjs
tests/e2e/flows/customer.mjs
tests/e2e/flows/helpers.mjs
tests/e2e/flows/storefront.mjs
tests/e2e/lib.mjs
tests/e2e/mock-firebase/mock.js
tests/e2e/run.mjs
tests/rules/access.rules.test.mjs
tests/rules/admin.rules.test.mjs
tests/rules/auditView.rules.test.mjs
tests/rules/consistency.test.mjs
tests/rules/contentAdmin.rules.test.mjs
tests/rules/coupons.rules.test.mjs
tests/rules/customerAdmin.rules.test.mjs
tests/rules/harness.mjs
tests/rules/inventory.rules.test.mjs
tests/rules/migration.rules.test.mjs
tests/rules/orderBudget.rules.test.mjs
tests/rules/orderDiagnosis.rules.test.mjs
tests/rules/orders.rules.test.mjs
tests/rules/products.rules.test.mjs
tests/rules/reportAdmin.rules.test.mjs
tests/rules/reviewMod.rules.test.mjs
tests/rules/reviews.rules.test.mjs
tests/rules/rules-engine.mjs
tests/rules/settings.rules.test.mjs
tests/rules/shipping.rules.test.mjs
tests/rules/staff.rules.test.mjs
tests/rules/supportDesk.rules.test.mjs
tests/rules/taxonomy.rules.test.mjs
tests/unit/auditView.test.mjs
tests/unit/checkout-form.test.mjs
tests/unit/content.test.mjs
tests/unit/contentFlow.test.mjs
tests/unit/csv.test.mjs
tests/unit/customerFlow.test.mjs
tests/unit/format.test.mjs
tests/unit/ids.test.mjs
tests/unit/markdown.test.mjs
tests/unit/pricing.test.mjs
tests/unit/readiness.test.mjs
tests/unit/reportFlow.test.mjs
tests/unit/search.test.mjs
tests/unit/slug.test.mjs
tests/unit/stats.test.mjs
tests/unit/sw.test.mjs
```

---
## Appendix: collections and document structures (docs/DATA_MODEL.md)
# Data model (Firestore) — what exists, who may touch it

`firestore.rules` is the single source of truth (scenario tests in `tests/rules`). This page is the readable
summary. Document ids in `code` style. "staff:perm" = active staff whose role has that permission (Super Admin has all).
All timestamps are Firestore Timestamps; writers use the `TS` sentinel (`js/shared/ops.js`) = `serverTimestamp()`.

## Staff, audit, settings, content
| Path | Shape | Read | Write |
|---|---|---|---|
| `staff/{uid}` | `{role, active, email, name, createdAt, updatedAt, createdBy}` (**only** these keys; role ∈ super_admin, store_admin, product_manager, order_manager, inventory_manager, customer_support, reporting) | self, staff:staff.manage | staff:staff.manage |
| `auditLogs/{id}` | `{actorUid, actorEmail, actorRole, action, entity, entityId, summary(≤600), before, after, createdAt}` — `actorRole` must equal the writer's own role, `createdAt` is the server time, nothing is ever edited or deleted. Shown at *Admin → Audit log*; see "Audit log" below | staff:audit.read (Super Admin, Store Admin) | any active staff, create only (`auditOp(actor(), {...})`) |
| `activity_logs/{id}` | the pre-upgrade log of the old site (shape not guaranteed; **not shown anywhere in the new admin**) | staff:audit.read | never |
| `settings/public` | store name, tagline, logoUrl, contact{whatsapp,email,phone,address}, social{facebook,instagram,youtube,tiktok}, payments{cod,bkash,nagad:{enabled,number,accountType,note}}, checkout{returnWindowDays}, integrations{tawk}, announcement{enabled,text,link}, seo{title,description}, ui{banglaDigits}, orderPrefix | everyone | staff:settings.write |
| `settings/private` | `{lowStockThreshold, notifyEmails[], invoice{businessName,address,phone,note}}` | staff:settings.read | staff:settings.write |
| `meta/catalog` | `{version: ms, updatedAt}` — cache-busting stamp, `catalogStampOp(Date.now())` | everyone | any staff who writes catalog data |
| `content/home` | `{sections: Section[] (≤ 24), updatedAt}` — rules check only the two keys and the list size; every section's own shape is validated by `validateHome` (`js/shared/contentModel.js`) before saving and sanitised again by `normalizeHome` on every read | everyone | staff:content.write |
| `pages/{slug}` | `{title 1–120, body(markdown ≤ 30000), visible, footer, sort, seoTitle ≤ 70, seoDescription ≤ 200, updatedAt}` — exactly these keys; the id is the public address `/page/<slug>` (`^[a-z0-9]+(-[a-z0-9]+)*$`, ≤ 60) and never changes after creation | `visible==true` or staff:content.write | staff:content.write (create / update / delete) |
| `shippingZones/{id}` | `{name, districts[], fee, freeOver|null, etaMin, etaMax, active, sort, updatedAt}` | everyone | staff:shipping.write |

## Catalog
| Path | Shape | Read | Write |
|---|---|---|---|
| `categories/{id}` | `{name, slug, parentId|null (one level of sub-categories), image, imagePath, icon, description(≤300), sort, visible, createdAt, updatedAt}` — `imagePath` is the Storage path of an uploaded picture (empty for a pasted link) so the file is removed with the category | `visible==true` or staff:products.read / categories.write | staff:categories.write |
| `brands/{id}` | `{name, slug, logo, logoPath, description(≤300), visible, createdAt, updatedAt}` | `visible==true` or staff:products.read / brands.write | staff:brands.write |
The rules only check the permission here; names, slugs, depth and uniqueness are enforced by `planTaxonomySave` / `planTaxonomyRemove` (`js/shared/taxonomyFlow.js`). A rename also copies the new name into the products of that category/brand (`categoryName` / `brandName`), in separate chunks.
| `products/{id}` | see below (≤ 90 keys; `validProduct()` enforces name 1–200, slug `^[a-z0-9]+(-[a-z0-9]+)*$` ≤120, status ∈ draft/published/archived, type ∈ simple/variable, integer price 0–1e8, salePrice null or < price) | `status=='published'` or staff:products.read | staff:products.write (create/update), staff:products.delete; reviews moderators may update only `ratingAvg, ratingCount, ratingSum, updatedAt` |
| `productPrivate/{id}` | `{costPrice, supplier, notes}` | staff:costs.read | staff:products.write |
| `slugIndex/{slug}` → `{productId}`, `skuIndex/{sku}` → `{productId, variantId|null}` | uniqueness helpers | staff:products.read | staff:products.write |
| `inventory/{key}` | key = `productId` or `productId__variantId`. `{productId, variantId|null, categoryId, sku, price, salePrice|null, saleStart|null, saleEnd|null, stock, reserved, track, allowBackorder, maxPerOrder, active, lowStockThreshold, updatedAt}` — **authoritative price/stock used at checkout** | everyone | create/delete staff:products.write; update staff:products.write or inventory.adjust (always include `updatedAt`), staff:orders.update only `stock/reserved/lastOrderId/updatedAt`; customers only bump `reserved`+`lastOrderId` inside their order batch |
| `inventoryMovements/{id}` | `movementOp(...)`: `{key, productId, variantId, sku, type, delta, reservedDelta, refType, refId, note, stockAfter, actorUid, actorEmail, createdAt}` immutable | staff:inventory.read | staff:inventory.adjust or orders.update (create only) |
| `suppliers/{id}`, `purchases/{id}` | optional purchasing records (purchases immutable) | staff:inventory.read | staff:inventory.adjust |

Product document fields: `name, slug, status, type, categoryId, categoryName, brandId, brandName, price, salePrice, saleStart, saleEnd, sku,
images[{id,url,thumb,alt,w,h,path,thumbPath}] (≤12), icon, shortDescription, description(markdown), highlights[string], specs[{label,value}],
tags[string], options[{name, values[]}] (≤3), variants[{id, optionValues{[optionName]: value}, sku, image, active}] (≤40), featured, soldCount,
ratingAvg, ratingCount, ratingSum, seoTitle, seoDescription, createdAt, updatedAt, schemaVersion`. For `type:'variable'` every variant has its own
`inventory/{productId}__{variantId}` doc; simple products use `inventory/{productId}`. Legacy (pre-upgrade) products lack `status/type` and are adapted
at read time by `normalizeProduct` until the migration upgrades them.

## Marketing
| Path | Shape | Read | Write |
|---|---|---|---|
| `coupons/{CODE}` | `{code, type: percent|fixed|free_shipping, value, maxDiscount|null, minOrder, appliesTo: all|products|categories, productIds[], categoryIds[], excludeSaleItems, startsAt|null, endsAt|null, usageLimit|null, usedCount, perCustomerLimit|null, customerIds[], active, description, createdAt, updatedAt, lastOrderId}` | get: any signed-in user; list: staff:coupons.read | staff:coupons.write; customers only `usedCount+1` + `lastOrderId` inside their order batch |
| `couponUsage/{CODE__UID}` | `{code, userId, count, lastOrderId, updatedAt}` | owner (get), staff:coupons.read | customer at checkout; staff:coupons.write |
| `paymentTrx/{TRXID}` | `{orderId, userId, method, createdAt}` — a TrxID can belong to one order | staff:orders.read | customer at checkout; delete staff:payments.verify |

## Customers
| Path | Shape | Read | Write |
|---|---|---|---|
| `users/{uid}` | `{displayName, email, phone, photoURL, notifyPrefs, createdAt, lastLoginAt, updatedAt, defaultAddressId, lastOrderAt}` + staff flags `restricted, restrictedReason (3–200 chars when restricting), restrictedAt` | owner, staff:customers.read (list too) | owner (profile keys; `lastOrderAt` only inside checkout, 15 s cooldown, blocked when `restricted` — a restricted account can still sign in and browse, it just cannot place orders); staff:customers.write flags only |
| `diagnostics/{uid}` | `{rules: int, at: server time}` — the checkout's **probe**, written only after an order was refused: the rules accept it only when `rules <=` their own revision (currently **1**, = `APP.rulesRevision` in `js/shared/constants.js`; `tests/rules/orderDiagnosis.rules.test.mjs` fails when they differ). A refusal therefore proves that the rules deployed in Firebase are older than the site; the stored `at` also tells the browser the server's clock. Never deleted | owner | owner, create/update only with exactly these two keys |
| `users/{uid}/addresses/{id}` | `{label,name,phone,district,upazila,area,postalCode,line1,isDefault,updatedAt}` | owner only | owner |
| `users/{uid}/wishlist/{pid}` | `{productId, addedAt}` | owner | owner |
| `users/{uid}/cart/main` | `{items: {lineKey: qty}, updatedAt}` (≤60 lines) | owner | owner |
| `users/{uid}/notifications/{id}` | `{title, body, kind: order|support|…, orderNumber, ticketId, read, createdAt}` (a staff reply to a support ticket carries `ticketId`, an order update `orderNumber`) | owner | create: staff (orders.update / support.reply); owner may only set `read`, or delete |
| `userPrivate/{uid}/notes/{noteId}` | internal staff note about a customer: `{text 1–1000, authorUid, authorEmail, createdAt}` — one document per note so two people never overwrite each other; never edited, only created / deleted; the customer can never read them (the root document `userPrivate/{uid}` is not used by the UI) | staff:customers.read | create / delete staff:customers.write |
| `newsletter/{email}` | `{email, source, createdAt}` (id = lower-cased e-mail) | staff:customers.read | anyone (create/update own shape), delete staff:customers.write |

## Orders
| Path | Shape | Read | Write |
|---|---|---|---|
| `orders/{SV-yymmdd-XXXXXX}` | schema v2: `{schemaVersion:2, orderNumber, userId, customer{name,phone,email}, address{name,phone,district,upazila,area,postalCode,line1,notes}, zoneId, zoneName, items{lineKey:{productId,variantId,sku,name,variantLabel,unitPrice,regularPrice,qty,lineTotal,image,categoryId}}, itemOrder[lineKey] (1–5), totals{subtotal,eligibleSubtotal,discount,shipping,tax:0,total}, couponCode, payment{method:cod|bkash|nagad, status, trxId, senderNumber, amountDue [+receivedAmount, verifiedAt, verifiedBy, failReason, collectedAt]}, status, notes{customer}, createdAt, updatedAt [+ shipping{carrier,trackingNo,trackingUrl}, refund{amount,method,at,by}, confirmedAt, shippedAt, deliveredAt, cancelledAt, cancelReason, returnRequestedAt]}`. Legacy orders (no schemaVersion; items array, `timestamp`, `totalAmount`…) are read through `normalizeOrder`. | owner, staff:orders.read | create: customer only via `placeOrder` (rules re-derive prices/totals/shipping/coupon from catalog docs in the same batch); customer: cancel pending-unpaid, request return of delivered, resubmit TrxID after failed payment; staff:orders.update (status per transition table; payment needs payments.verify/orders.refund; cancel needs orders.cancel) |
| `orders/{id}/events/{eid}` | `timelineOp`: `{type, status, note, visibility: customer|internal, userId, actorUid, actorRole, createdAt}` immutable | owner (visibility `customer`), staff:orders.read | staff:orders.update or support.reply (create) |
| `orderPrivate/{id}` | internal staff notes | staff:orders.read | staff:orders.update |
| `returns/{orderNumber}` | `{orderNumber, userId, lines[], reason, details, status, createdAt, updatedAt}` | owner, staff:orders.read | customer creates (with the order status flip in the same batch); staff:orders.update |
| `refunds/{id}` | `{orderNumber, userId, amount, method, note, actorUid, createdAt}` | owner, staff:orders.read | staff:orders.refund |

Order lifecycle: pending → confirmed → processing → packed → shipped → delivered; side exits cancelled / return_requested → returned → refund_pending → refunded.
Stock: reserved at placement; physically deducted when shipped (or delivered if never shipped); released on pre-ship cancel; optional restock on return.
Use the planners in `js/shared/orderFlow.js` (`planStatusChange`, `planPaymentAction`, `planRefund`, `planReservationRecount`) — never hand-write order updates.

## What a checkout needs from the shop's data
Firestore reports **every** rule failure as the same "permission denied" — it never says which field or which rule. When a document that an order is checked
against lacks a field or holds a field of the wrong type, the rules cannot evaluate the order and refuse it, although the customer did nothing wrong.
The site therefore checks these documents itself (`js/shared/orderDiagnosis.js`; `tests/rules/orderDiagnosis.rules.test.mjs` runs every field of every
document through both this module and the rules interpreter and fails if "refused" and "problem found" ever disagree). It names the field at checkout
(*Technical details*, reference `CK-DATA`) and for the whole shop at *Admin → Setup → Checkout data*.

| Document | What the order rules need (a field the rules read with a default may be absent; a **present** value of the wrong type is a problem) |
|---|---|
| `inventory/{key}` of every line | `active: true` · `price` a number ≥ 0 · `salePrice` null or a number ≥ 0 (while a sale is live `saleStart` / `saleEnd` null or timestamps) · `productId` text, and the document id equals `productId` (simple) or `productId__variantId` · `categoryId` text ≤ 60 if present · `maxPerOrder` a number if present (missing = 50) · when `track: true`: `reserved` a number if present, `stock` a number unless `allowBackorder: true` |
| `shippingZones/{zoneId}` | `active: true` (**a missing flag is not "on"** for the rules, while the storefront list treats it as on) · `name` · `districts` a list that contains the order's district · `fee` a number · `freeOver` null or a number |
| `coupons/{CODE}` (only when used) | `active: true` · `type` · `value` a number for percent / fixed · `appliesTo` (and `productIds` / `categoryIds` as lists for those scopes) · `usedCount` a number (0 for a new coupon) · limits, `minOrder` numbers · `startsAt` / `endsAt` null or timestamps |
| `users/{uid}` | exists (made at sign-in; the checkout repairs a missing one) · not `restricted` · `lastOrderAt` older than the 15 s cooldown |

A document that is merely switched off (`active: false`) is not a data problem: it is "unavailable" and the order builder says so.

## Audit log (`auditLogs`)
Every staff action is one `auditOp(actor, {action, entity, entityId, summary, before, after})` added to the same atomic batch as the change itself
(`js/shared/orderFlow.js`). The rules accept an entry only from an **active** staff member whose `actorRole` equals their own role, with exactly the keys
`actorUid, actorEmail, actorRole, action, entity, entityId, summary, before, after, createdAt` (server time), and never allow edits or deletes.
They do **not** require that a change comes with an entry — logging is done by the admin app (see docs/STATUS.md).
Action codes in use (not exhaustive — new modules may add more; the viewer shows any code): `order.status · order.note · order.shipping · order.refund · product.create/update/delete/status ·
inventory.adjust/import/recount · category|brand.create/update/delete · category.reorder · shipping.create/update/activate/deactivate/delete · coupon.create/update/activate/deactivate/delete ·
review.approve/reject/pending/delete/reports_dismiss · ticket.reply/status/priority · customer.restrict/unrestrict/note_add/note_delete · newsletter.remove · content.home_save ·
page.create/update/show/hide/footer_on/footer_off/delete · settings.update · staff.create/role/activate/deactivate/update/remove · migration.v2 · report.export`.
The viewer (`js/admin/pages/audit.js`) reads `orderBy createdAt desc` with an optional `createdAt >=` (same field → no composite index), 100 entries per page, at most 1000 loaded;
text/area/person filters run on the loaded entries. Only Super Admin and Store Admin hold `audit.read`.

## Reviews, support, mail
| Path | Shape | Read | Write |
|---|---|---|---|
| `reviews/{PRODUCTID__UID}` | `{productId,userId,userName,rating 1–5,title,text,status: pending|approved|rejected,verified,orderNumber,lineKey,helpfulCount,createdAt,updatedAt}` + moderation stamps written by staff: `moderatedBy, moderatedAt, moderationNote` (the reason of a rejection, shown to the author). A review counts towards the product's `ratingSum/ratingCount/ratingAvg` only while approved — `planReviewModeration` rewrites those three fields in the same batch | approved, own, staff:reviews.moderate | customer creates `pending` (verified only for a delivered order that contains the product), edits own pending, +1 helpful once (`reviews/{id}/votes/{uid}`), deletes own pending; staff:reviews.moderate anything |
| `reviewReports/{reviewId__uid}` | `{reviewId, productId, reporterId, reason, createdAt}` | staff:reviews.moderate | signed-in create; staff:reviews.moderate update/delete |
| `supportTickets/{TK-yymmdd-XXXXXX}` | `{userId|null, name, email, phone, subject, message, orderNumber, status: open|answered|closed, priority: normal|high|urgent (customers always create normal), lastAuthor: customer|staff, createdAt, updatedAt}` | owner, staff:support.read | create: anyone (guests have `userId:null`); owner may re-open (`status/lastAuthor/updatedAt`); staff:support.reply anything |
| `supportTickets/{id}/messages/{mid}` | `{authorType: customer|staff, authorUid, text, createdAt}` immutable | owner, staff:support.read | owner (customer messages), staff:support.reply (staff messages) |
| `mail/{id}` | outbox for the optional "Trigger Email from Firestore" extension (`{to, message:{subject,text,html}}`) | staff:mail.send | staff:mail.send (create only) |

## Query rules of thumb (these decide whether a page works in production)
* **Rules are not filters.** A list query is allowed only if the query's own constraints prove every possible result is readable:
  public lists must carry `where('status','==','published')` (products) or `where('visible','==',true)` (categories, brands, pages);
  customers list their orders with `where('userId','==',uid)`; order events need `userId` and `visibility` equality filters;
  product reviews need `productId` + `status=='approved'` equality filters. Staff with the permission may list unconstrained.
* **No composite indexes** (`firestore.indexes.json` is empty): use only equality filters with no `orderBy`, or a single `orderBy` with no filter
  (or an inequality on that same field). Sort/filter the rest in the browser. `where('a','==',x).orderBy('b')` WILL fail in production.
* Documents lacking a field are skipped by `orderBy` on that field; legacy orders have `timestamp` instead of `createdAt` (admin runs two queries and merges — see `js/data/ordersAdmin.js`).
* A `get` of a missing/hidden doc is *denied*, not "not found" → use `getDocDataSafe`.
* Time ranges (reports, the audit viewer) are one inequality pair **on the field they sort by** (`createdAt >= x`, `createdAt <= y`, `orderBy createdAt`) — allowed without an index.
  Reports store nothing: they read the `orders` of the period (newest 5000) and add everything up in the browser (`js/shared/reportFlow.js`).
* Atomic batches: ≤ 20 rule access calls; keep staff batches ≤ 18 ops (`commitAtomic` throws above 20, `commitChunked` splits bulk jobs into independent atomic chunks — only for idempotent jobs).
  Every staff write of catalog data also writes `catalogStampOp(Date.now())`; every staff action writes an `auditOp(...)`; staff inventory writes include `updatedAt`.
