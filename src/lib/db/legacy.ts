/** Readers for documents written by older versions; logic is the tested ShopVerse code. */
export { normalizeOrder } from '../../../legacy/js/shared/orderModel.js';
export { normalizeProduct } from '../../../legacy/js/shared/productModel.js';
export { normalizeText } from '../../../legacy/js/shared/search.js';
export { renderMarkdown } from '../../../legacy/js/shared/markdown.js';
export { assetUrl } from '../../../legacy/js/shared/productModel.js';
export { effectivePrice, maxOrderQty } from '../../../legacy/js/shared/pricing.js';
export { ORDER_STATUS } from '../../../legacy/js/shared/constants.js';
export { OrderBuildError, buildOrder } from '../../../legacy/js/shared/orderBuilder.js';
export { lineKey, makeOrderNumber, normalizeCouponCode } from '../../../legacy/js/shared/id.js';
export { toMillis, zoneForDistrict } from '../../../legacy/js/shared/pricing.js';
export { DISTRICTS } from '../../../legacy/js/shared/constants.js';
export { toOrderInput, validateForm } from '../../../legacy/js/store/lib/checkoutForm.js';
export { allowedNext, planPaymentAction, planStatusChange, requiredPermission } from '../../../legacy/js/shared/orderFlow.js';
