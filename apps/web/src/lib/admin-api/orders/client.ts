/** The bookings screens talk to this and never know whether the data is sample or real. */
import type {
  CancelRefusal,
  cancelOrderRequestSchema,
  CancelOrderResponse,
  OrderDetail,
  orderExportQuerySchema,
  OrderList,
  orderListQuerySchema,
  orderNoteRequestSchema,
  OrderNoteResponse,
  pickupRequestSchema,
  PickupRefusal,
  PickupResponse,
  ResendVoucherResponse,
} from '@safeadventures/shared';
import type { z } from 'zod';
import type { ClientResult } from '../client-result.ts';

/** Queries and bodies as a caller writes them: fields with defaults may be left out. */
export type OrderListInput = z.input<typeof orderListQuerySchema>;
export type OrderExportInput = z.input<typeof orderExportQuerySchema>;
export type CancelOrderInput = z.input<typeof cancelOrderRequestSchema>;
export type PickupInput = z.input<typeof pickupRequestSchema>;
export type OrderNoteInput = z.input<typeof orderNoteRequestSchema>;

export interface OrdersClient {
  list(query: OrderListInput): Promise<ClientResult<OrderList>>;
  get(orderId: string): Promise<ClientResult<OrderDetail>>;
  /** The CSV file's text. */
  exportCsv(query: OrderExportInput): Promise<ClientResult<string>>;
  cancel(
    orderId: string,
    request: CancelOrderInput,
  ): Promise<ClientResult<CancelOrderResponse, CancelRefusal>>;
  updatePickup(
    orderId: string,
    request: PickupInput,
  ): Promise<ClientResult<PickupResponse, PickupRefusal>>;
  resendVoucher(orderId: string): Promise<ClientResult<ResendVoucherResponse>>;
  addNote(orderId: string, request: OrderNoteInput): Promise<ClientResult<OrderNoteResponse>>;
}
