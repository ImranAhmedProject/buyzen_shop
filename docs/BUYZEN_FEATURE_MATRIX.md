# Feature matrix (all target files are PLANNED)
| Old route | Old module | New file | Access |
|---|---|---|---|
| / | js/store/pages/home.js | src/app/(store)/page.tsx | public |
| /shop | js/store/pages/shop.js | src/app/(store)/shop/page.tsx | public |
| /search | js/store/pages/shop.js | src/app/(store)/search/page.tsx | public |
| /category/:slug | js/store/pages/shop.js | src/app/(store)/category/[slug]/page.tsx | public |
| /brand/:slug | js/store/pages/shop.js | src/app/(store)/brand/[slug]/page.tsx | public |
| /product/:slug | js/store/pages/product.js | src/app/(store)/product/[slug]/page.tsx | public |
| /cart | js/store/pages/cart.js | src/app/(store)/cart/page.tsx | public |
| /checkout | js/store/pages/checkout.js | src/app/(store)/checkout/page.tsx | login |
| /order-success/:id | js/store/pages/order-success.js | src/app/(store)/order-success/[id]/page.tsx | login |
| /account | js/store/pages/account.js | src/app/(account)/account/page.tsx | login |
| /account/*rest | js/store/pages/account.js | src/app/(account)/account/[...rest]/page.tsx | login |
| /wishlist | js/store/pages/wishlist.js | src/app/(store)/wishlist/page.tsx | public |
| /track | js/store/pages/track.js | src/app/(store)/track/page.tsx | login |
| /track/:id | js/store/pages/track.js | src/app/(store)/track/[id]/page.tsx | login |
| /login | js/store/pages/login.js | src/app/(account)/login/page.tsx | public |
| /contact | js/store/pages/contact.js | src/app/(store)/contact/page.tsx | public |
| /page/:slug | js/store/pages/content.js | src/app/(store)/page/[slug]/page.tsx | public |
| /admin/#/ | js/admin/pages/dashboard.js | src/app/admin/page.tsx | staff |
| /admin/#/dashboard | js/admin/pages/dashboard.js | src/app/admin/dashboard/page.tsx | staff |
| /admin/#/reports | js/admin/pages/reports.js | src/app/admin/reports/page.tsx | reports.read |
| /admin/#/orders | js/admin/pages/orders.js | src/app/admin/orders/page.tsx | orders.read |
| /admin/#/orders/:id | js/admin/pages/order-detail.js | src/app/admin/orders/[id]/page.tsx | orders.read |
| /admin/#/customers | js/admin/pages/customers.js | src/app/admin/customers/page.tsx | customers.read |
| /admin/#/customers/:id | js/admin/pages/customer-detail.js | src/app/admin/customers/[id]/page.tsx | customers.read |
| /admin/#/coupons | js/admin/pages/coupons.js | src/app/admin/coupons/page.tsx | coupons.read |
| /admin/#/shipping | js/admin/pages/shipping.js | src/app/admin/shipping/page.tsx | shipping.write |
| /admin/#/reviews | js/admin/pages/reviews.js | src/app/admin/reviews/page.tsx | reviews.moderate |
| /admin/#/support | js/admin/pages/support.js | src/app/admin/support/page.tsx | support.read |
| /admin/#/support/:id | js/admin/pages/support-ticket.js | src/app/admin/support/[id]/page.tsx | support.read |
| /admin/#/products | js/admin/pages/products.js | src/app/admin/products/page.tsx | products.read |
| /admin/#/products/new | js/admin/pages/product-edit.js | src/app/admin/products/new/page.tsx | products.write |
| /admin/#/products/:id | js/admin/pages/product-edit.js | src/app/admin/products/[id]/page.tsx | products.read |
| /admin/#/categories | js/admin/pages/taxonomy.js | src/app/admin/categories/page.tsx | products.read |
| /admin/#/brands | js/admin/pages/taxonomy.js | src/app/admin/brands/page.tsx | products.read |
| /admin/#/inventory | js/admin/pages/inventory.js | src/app/admin/inventory/page.tsx | inventory.read |
| /admin/#/content | js/admin/pages/content-home.js | src/app/admin/content/page.tsx | content.write |
| /admin/#/content/pages | js/admin/pages/content-pages.js | src/app/admin/content/pages/page.tsx | content.write |
| /admin/#/content/pages/new | js/admin/pages/content-page-edit.js | src/app/admin/content/pages/new/page.tsx | content.write |
| /admin/#/content/pages/:slug | js/admin/pages/content-page-edit.js | src/app/admin/content/pages/[slug]/page.tsx | content.write |
| /admin/#/settings | js/admin/pages/settings.js | src/app/admin/settings/page.tsx | settings.read |
| /admin/#/staff | js/admin/pages/staff.js | src/app/admin/staff/page.tsx | staff.manage |
| /admin/#/audit | js/admin/pages/audit.js | src/app/admin/audit-logs/page.tsx | audit.read |
| /admin/#/setup | js/admin/pages/setup.js | src/app/admin/setup/page.tsx | staff |
| /admin/#/forbidden | js/admin/pages/forbidden.js | src/app/admin/forbidden/page.tsx | staff |
| PWA | sw.js, manifest | src/app/manifest.ts + service worker | public |