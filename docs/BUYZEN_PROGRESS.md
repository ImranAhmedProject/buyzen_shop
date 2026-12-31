# BuyZen progress (30 Dec 2026)
`[x]` done and checked locally · `[ ]` not done

- [x] 01 Audit: audit, architecture, feature matrix, migration map
- [x] 02 Foundation: Next.js, strict TypeScript, Tailwind tokens, logo, icons, ESLint, env example
- [ ] 02 leftover: Prettier
- [x] 03 Auth: SDKs, session cookie, 7-role permissions (matched to rules), logout revocation, rate limit
- [ ] 03 gate: a real login on staging or the Emulator
- [x] 04 Compatibility: rules unchanged, 567 old tests pass, CSP, audit writer + log page, legacy readers, read-only data report
- [ ] 04 leftover: Emulator rules tests, data report on real data (indexes and write migrations: none needed yet)
- [x] 05a Storefront: home rails, shop, category, brand, search, sort, product page, SEO basics, sitemap, robots (not yet seen with real data)
- [x] 05b Guest cart with server-checked price and stock
- [x] 05c Customer register, login, Google, password reset, order list and detail
- [x] 05d Checkout: server totals, zones, coupon, COD/bKash/Nagad, stock reservation, safe resubmit (tested with a fake database only)
- [ ] 05 Storefront leftover: price/brand/stock filters, suggestions, related products, CMS home sections
- [ ] 05 Account leftover: profile edit, addresses, cancel/return, payment resubmit, tracking, support, notifications, wishlist, reviews
- [x] 06a Orders: list, filters, detail, status changes with stock effects, payment verify/reject, COD paid (fake-database tests only)
- [x] 06b Products: list, search, create and edit simple products (fake-database tests only)
- [ ] 06 Products left: variants, bulk edit, CSV, duplicate, delete, image upload
- [x] 06c Inventory (stock changes, low stock, movements), categories and brands (add/edit/hide)
- [x] 06d Coupons, delivery zones, payment settings
- [ ] 06 Admin left: order refunds, notes, tracking, invoice; dashboard, products/variants/bulk/CSV, categories/brands, inventory/suppliers/purchases, orders/invoice, payments/refunds, customers, coupons, shipping, reviews, support, reports, staff, settings
- [ ] 06 fix: stop Reporting role reading customer PII (needs server reports)
- [ ] 07 Images: ImageKit/Cloudinary adapter, signed upload, URL field, legacy image migration
- [ ] 08 CMS: homepage builder, menus, pages, 5-column footer, newsletter, all old brand text
- [ ] 09 Python FastAPI: bulk import, migration, analytics, forecasting, scheduled reports, recommendations. Java only for a real integration
- [ ] 10 bn/en dictionaries, SEO, sitemap, structured data, PWA service worker, performance, accessibility
- [ ] 11 Integration, security and Playwright tests for all 7 roles, mobile and desktop
- [ ] 12 Security, database, deployment, rollback, test report and production checklist docs
- [ ] Spec extras: smart features (search suggestions, related products, stock alerts, completeness score, AI assists), email/SMS adapters
