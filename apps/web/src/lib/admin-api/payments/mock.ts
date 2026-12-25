/** The payments screen's data client on the sample bookings. No money moves. */
import {
  extractVatMinor,
  paymentExportQuerySchema,
  paymentListQuerySchema,
  refundRequestSchema,
  type PaymentExportQuery,
  type PaymentRow,
  type RefundResponse,
} from '@safeadventures/shared';
import { failed, refused, succeeded } from '../client-result.ts';
import { csvOf } from '../csv.ts';
import { createMockServer, type MockOptions } from '../mock-server.ts';
import type { PaymentsClient } from './client.ts';
import { createPaymentRows, dayOfRow } from './fixtures.ts';
import { refundableOf, totalsOf, withRefund, withRefundable } from './mock-sums.ts';

const HEADER = ['Date', 'Booking', 'Guest', 'Method', 'Type', 'Amount AED', 'VAT AED', 'Status'];
/** Money going back counts against the sum; money never taken has no VAT to report. */
function amountCells({ type, status, amountMinor }: PaymentRow) {
  const sign = type === 'refund' ? -1 : 1;
  const isTaken =
    type === 'refund' || !['due', 'failed', 'cancelled', 'requires_action'].includes(status);
  const vat = isTaken ? { amountMinor: sign * extractVatMinor(amountMinor) } : '';
  return [{ amountMinor: sign * amountMinor }, vat];
}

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
        const lines = matching(query.data).map((row) => [
          dayOfRow(row),
          row.reference,
          row.guestName,
          row.provider,
          row.type,
          ...amountCells(row),
          row.status,
        ]);
        return succeeded(csvOf(HEADER, lines));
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
