# Migration map
Collections and document IDs: UNCHANGED. New fields are optional and versioned.

| Old | New |
|---|---|
| js/shared/auditView.js | src/features/staff/auditView.ts |
| js/shared/constants.js | src/constants/ |
| js/shared/contentFlow.js | src/features/content/contentFlow.ts |
| js/shared/contentModel.js | src/features/content/contentModel.ts |
| js/shared/couponFlow.js | src/features/coupons/couponFlow.ts |
| js/shared/csv.js | src/lib/utilities/csv.ts |
| js/shared/customerFlow.js | src/features/customers/customerFlow.ts |
| js/shared/customerModel.js | src/features/customers/customerModel.ts |
| js/shared/id.js | src/lib/utilities/id.ts |
| js/shared/inventoryFlow.js | src/features/inventory/inventoryFlow.ts |
| js/shared/mailFlow.js | src/features/notifications/mailFlow.ts |
| js/shared/markdown.js | src/lib/utilities/markdown.ts |
| js/shared/migration.js | scripts/migration/ |
| js/shared/ops.js | src/lib/utilities/ops.ts |
| js/shared/orderBuilder.js | src/features/checkout/orderBuilder.ts |
| js/shared/orderDiagnosis.js | src/features/checkout/orderDiagnosis.ts |
| js/shared/orderFlow.js | src/features/orders/orderFlow.ts |
| js/shared/orderModel.js | src/features/orders/orderModel.ts |
| js/shared/pricing.js | src/features/checkout/pricing.ts |
| js/shared/productFlow.js | src/features/products/productFlow.ts |
| js/shared/productModel.js | src/features/products/productModel.ts |
| js/shared/readiness.js | src/lib/utilities/readiness.ts |
| js/shared/reportFlow.js | src/features/analytics/reportFlow.ts |
| js/shared/reviewFlow.js | src/features/reviews/reviewFlow.ts |
| js/shared/reviewModel.js | src/features/reviews/reviewModel.ts |
| js/shared/search.js | src/lib/utilities/search.ts |
| js/shared/settingsFlow.js | src/features/content/settingsFlow.ts |
| js/shared/shippingFlow.js | src/features/shipping/shippingFlow.ts |
| js/shared/slug.js | src/lib/utilities/slug.ts |
| js/shared/staffFlow.js | src/features/staff/staffFlow.ts |
| js/shared/stats.js | src/features/analytics/stats.ts |
| js/shared/supportFlow.js | src/features/support/supportFlow.ts |
| js/shared/taxonomyFlow.js | src/features/categories/taxonomyFlow.ts |
| js/shared/ticketModel.js | src/features/support/ticketModel.ts |
| js/data/* | src/services/ + src/lib/firebase/ |
| js/admin/data/* | Server Actions inside each feature |
| js/core/i18n.js | src/lib/i18n/ (bn default, en) |
| js/admin/lib/images.js | src/lib/storage/ provider adapter |
| css/tokens.css | Tailwind theme tokens |

Images: keep existing URLs and paths readable; copy to the new host with a dry-run, resumable script; never delete originals.