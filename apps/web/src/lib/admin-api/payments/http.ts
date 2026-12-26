/** The payments client over the API: `/v1/admin/payments` and a booking's refunds. */
import { paymentListSchema, REFUND_REFUSALS, refundResponseSchema } from '@safeadventures/shared';
import { httpRequest, httpText } from '../http-request.ts';
import type { PaymentsClient } from './client.ts';

const PAYMENTS = '/v1/admin/payments';

/** The filters that are set, as a query string: the API refuses an empty one. */
function queryOf(filters: object): string {
  const set = Object.entries(filters).filter(([, value]) => value !== undefined && value !== '');
  const query = new URLSearchParams(set.map(([name, value]) => [name, String(value)])).toString();
  return query ? `?${query}` : '';
}

/** Another request holds the booking's money: it may yet move, so nothing is known. */
const UNSETTLED = ['refund_in_progress', 'cancel_in_progress', 'refund_reconciled'];

export const createHttpPaymentsClient = (): PaymentsClient => ({
  list: (query) => httpRequest(`${PAYMENTS}${queryOf(query)}`, paymentListSchema),
  exportCsv: (query) => httpText(`${PAYMENTS}/export.csv${queryOf(query)}`),
  refund: (orderId, body) =>
    httpRequest(`/v1/admin/orders/${encodeURIComponent(orderId)}/refunds`, refundResponseSchema, {
      method: 'POST',
      body,
      reasons: REFUND_REFUSALS,
      unsettled: UNSETTLED,
    }),
});
