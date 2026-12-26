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
import type { OrdersClient } from './client.ts';

const ORDERS = '/v1/admin/orders';

const orderPath = (orderId: string, action = '') =>
  `${ORDERS}/${encodeURIComponent(orderId)}${action}`;

/** The filters that are set, as a query string: the API refuses an empty one. */
function queryOf(filters: object): string {
  const set = Object.entries(filters).filter(([, value]) => value !== undefined && value !== '');
  const query = new URLSearchParams(set.map(([name, value]) => [name, String(value)])).toString();
  return query ? `?${query}` : '';
}

export function createHttpOrdersClient(): OrdersClient {
  return {
    list: (query) => httpRequest(`${ORDERS}${queryOf(query)}`, orderListSchema),
    get: (orderId) => httpRequest(orderPath(orderId), orderDetailSchema),
    exportCsv: (query) => httpText(`${ORDERS}/export.csv${queryOf(query)}`),
    cancel: (orderId, body) =>
      httpRequest(orderPath(orderId, '/cancel'), cancelOrderResponseSchema, {
        method: 'POST',
        body,
        reasons: CANCEL_REFUSALS,
        // Money was found to have gone already: the booking has to be read again.
        unsettled: ['refund_reconciled'],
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
