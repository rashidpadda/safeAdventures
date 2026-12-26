/** The payments screen's data client on the sample bookings. No money moves. */
import {
  paymentExportQuerySchema,
  paymentListQuerySchema,
  paymentsCsv,
  refundRequestSchema,
  type PaymentExportQuery,
  type PaymentRow,
  type RefundResponse,
} from '@safeadventures/shared';
import { failed, refused, succeeded } from '../client-result.ts';
import { createMockServer, type MockOptions } from '../mock-server.ts';
import type { PaymentsClient } from './client.ts';
import { createPaymentRows, dayOfRow } from './fixtures.ts';
import { refundableOf, totalsOf, withRefund, withRefundable } from './mock-sums.ts';

export function createMockPaymentsClient({
  isProviderDown = () => false,
  ...options
}: MockOptions & { isProviderDown?: () => boolean } = {}): PaymentsClient {
  let rows = createPaymentRows(options.now?.());
  const server = createMockServer<PaymentRow>([], options);
  const answered = new Map<string, RefundResponse>();

  const matching = ({ type, status, from, to, q }: PaymentExportQuery) =>
    (server.isEmpty() ? [] : rows).filter(
      (row) =>
        (!q || row.reference.toLowerCase().includes(q.trim().toLowerCase())) &&
        (!type || row.type === type) &&
        (!status || row.status === status) &&
        (!from || dayOfRow(row) >= from) &&
        (!to || dayOfRow(row) <= to),
    );

  return {
    list: (input) =>
      server.answer(() => {
        const query = paymentListQuerySchema.safeParse(input);
        if (!query.success) return failed('refused');
        const found = matching(query.data);
        const { page, pageSize } = query.data;
        const items = found
          .slice((page - 1) * pageSize, page * pageSize)
          .map((row) => withRefundable(rows, row));
        const answer = { items, total: found.length, page, pageSize, totals: totalsOf(found) };
        return succeeded(structuredClone(answer));
      }),
    exportCsv: (input) =>
      server.answer(() => {
        const query = paymentExportQuerySchema.safeParse(input);
        if (!query.success) return failed('refused');
        return succeeded(paymentsCsv(matching(query.data)));
      }),
    refund: (orderId, input) =>
      server.answer(() => {
        const request = refundRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        const { amountMinor, idempotencyKey } = request.data;
        const already = answered.get(idempotencyKey);
        if (already) return succeeded(already);
        if (!rows.some((row) => row.orderId === orderId)) return failed('notFound');
        if (amountMinor > refundableOf(rows, orderId)) return refused('over_refundable');
        if (isProviderDown()) return refused('provider_failed');
        const changed = withRefund(rows, orderId, amountMinor, options.now?.() ?? new Date());
        rows = changed.rows;
        answered.set(idempotencyKey, changed.answer);
        return succeeded(changed.answer);
      }),
  };
}
