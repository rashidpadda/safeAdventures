/** The bookings client over the API: `/v1/admin/orders`. */
import {
  CANCEL_REFUSALS,
  cancelOrderResponseSchema,
  orderDetailSchema,
  orderListSchema,
  orderNoteResponseSchema,
  PICKUP_REFUSALS,
  pickupResponseSchema,
  resendVoucherResponseSchema,
} from '@safeadventures/shared';
import { httpRequest, httpText } from '../http-request.ts';
import { queryString } from '../query-string.ts';
import type { OrdersClient } from './client.ts';

const ORDERS = '/v1/admin/orders';

const orderPath = (orderId: string, action = '') =>
  `${ORDERS}/${encodeURIComponent(orderId)}${action}`;

export function createHttpOrdersClient(): OrdersClient {
  return {
    list: (query) => httpRequest(`${ORDERS}${queryString(query)}`, orderListSchema),
    get: (orderId) => httpRequest(orderPath(orderId), orderDetailSchema),
    exportCsv: (query) => httpText(`${ORDERS}/export.csv${queryString(query)}`),
    cancel: (orderId, body) =>
      httpRequest(orderPath(orderId, '/cancel'), cancelOrderResponseSchema, {
        method: 'POST',
        body,
        reasons: CANCEL_REFUSALS,
      }),
    updatePickup: (orderId, body) =>
      httpRequest(orderPath(orderId, '/pickup'), pickupResponseSchema, {
        method: 'PATCH',
        body,
        reasons: PICKUP_REFUSALS,
      }),
    resendVoucher: (orderId) =>
      httpRequest(orderPath(orderId, '/voucher/resend'), resendVoucherResponseSchema, {
        method: 'POST',
        body: {},
      }),
    addNote: (orderId, body) =>
      httpRequest(orderPath(orderId, '/notes'), orderNoteResponseSchema, { method: 'POST', body }),
  };
}
