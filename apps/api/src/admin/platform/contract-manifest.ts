import {
  auditListSchema,
  cancelOrderResponseSchema,
  meSchema,
  orderNoteResponseSchema,
  orderDetailSchema,
  dashboardSchema,
  tourReportSchema,
  manifestSchema,
  deleteProductResponseSchema,
  uploadResponseSchema,
  addonSchema,
  priceRuleListSchema,
  priceRuleSchema,
  deletePriceRuleResponseSchema,
  productListSchema,
  variantSchema,
  productSchema,
  orderListSchema,
  pickupResponseSchema,
  resendVoucherResponseSchema,
} from '@safeadventures/shared';
import { z } from 'zod';

/**
 * What each admin route answers with, by method and path. A new route adds its line, and its HTTP
 * spec parses the answer with that schema.
 */
export const RESPONSE_SCHEMAS: Record<string, z.ZodTypeAny> = {
  'GET /admin/me': meSchema,
  'GET /admin/audit': auditListSchema,
  'GET /admin/dashboard': dashboardSchema,
  'GET /admin/reports/tours': tourReportSchema,
  'GET /admin/availability/:date/manifest': manifestSchema,
  'POST /admin/assets': uploadResponseSchema,
  'POST /admin/catalog/products/:productId/addons': addonSchema,
  'PATCH /admin/catalog/products/:productId/addons/:addonId': addonSchema,
  'GET /admin/catalog/variants/:variantId/price-rules': priceRuleListSchema,
  'POST /admin/catalog/variants/:variantId/price-rules': priceRuleSchema,
  'PATCH /admin/catalog/variants/:variantId/price-rules/:ruleId': priceRuleSchema,
  'DELETE /admin/catalog/variants/:variantId/price-rules/:ruleId': deletePriceRuleResponseSchema,
  'GET /admin/catalog/products': productListSchema,
  'GET /admin/catalog/products/:id': productSchema,
  'POST /admin/catalog/products': productSchema,
  'PATCH /admin/catalog/products/:id': productSchema,
  'POST /admin/catalog/products/:id/duplicate': productSchema,
  'DELETE /admin/catalog/products/:id': deleteProductResponseSchema,
  'POST /admin/catalog/products/:productId/variants': variantSchema,
  'PATCH /admin/catalog/products/:productId/variants/:variantId': variantSchema,
  'GET /admin/orders': orderListSchema,
  // A file, not JSON.
  'GET /admin/orders/export.csv': z.string(),
  'GET /admin/orders/:id': orderDetailSchema,
  'POST /admin/orders/:id/cancel': cancelOrderResponseSchema,
  'POST /admin/orders/:id/notes': orderNoteResponseSchema,
  'PATCH /admin/orders/:id/pickup': pickupResponseSchema,
  'POST /admin/orders/:id/voucher/resend': resendVoucherResponseSchema,
};
