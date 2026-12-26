/** The payments client over the API: `/v1/admin/payments` and a booking's refunds. */
import { paymentListSchema, REFUND_REFUSALS, refundResponseSchema } from '@safeadventures/shared';
import { httpRequest, httpText } from '../http-request.ts';
import { queryString } from '../query-string.ts';
import type { PaymentsClient } from './client.ts';

const PAYMENTS = '/v1/admin/payments';

/** Another request holds the booking's money: it may yet move, so nothing is known. */
const UNSETTLED = ['refund_in_progress', 'cancel_in_progress'];

export const createHttpPaymentsClient = (): PaymentsClient => ({
  list: (query) => httpRequest(`${PAYMENTS}${queryString(query)}`, paymentListSchema),
  exportCsv: (query) => httpText(`${PAYMENTS}/export.csv${queryString(query)}`),
  refund: (orderId, body) =>
    httpRequest(`/v1/admin/orders/${encodeURIComponent(orderId)}/refunds`, refundResponseSchema, {
      method: 'POST',
      body,
      reasons: REFUND_REFUSALS,
      unsettled: UNSETTLED,
    }),
});
