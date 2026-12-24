/** The payments screen talks to this and never knows whether the data is sample or real. */
import type {
  PaymentList,
  paymentExportQuerySchema,
  paymentListQuerySchema,
  RefundRefusal,
  refundRequestSchema,
  RefundResponse,
} from '@safeadventures/shared';
import type { z } from 'zod';
import type { ClientResult } from '../client-result.ts';

export type PaymentListInput = z.input<typeof paymentListQuerySchema>;
export type PaymentExportInput = z.input<typeof paymentExportQuerySchema>;
export type RefundInput = z.input<typeof refundRequestSchema>;

export interface PaymentsClient {
  list(query: PaymentListInput): Promise<ClientResult<PaymentList>>;
  /** The CSV file's text, with VAT columns. */
  exportCsv(query: PaymentExportInput): Promise<ClientResult<string>>;
  /** Repeating a request with the same key refunds once. */
  refund(
    orderId: string,
    request: RefundInput,
  ): Promise<ClientResult<RefundResponse, RefundRefusal>>;
}
