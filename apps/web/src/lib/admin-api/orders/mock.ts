/** The bookings client over invented data held in memory: a reload starts again. */
import {
  cancelOrderRequestSchema,
  orderExportQuerySchema,
  orderListQuerySchema,
  orderNoteRequestSchema,
  pickupRequestSchema,
  type PickupRefusal,
  type PickupResponse,
  type CancelOrderResponse,
  type CancelRefusal,
  type OrderDetail,
} from '@safeadventures/shared';
import { failed, succeeded } from '../client-result.ts';
import { createMockServer, type MockOptions } from '../mock-server.ts';
import type { OrdersClient } from './client.ts';
import { createOrderFixtures } from './fixtures.ts';
import { cancelled, withNote, withPickup } from './mock-changes.ts';
import { ordersCsv } from './mock-csv.ts';
import { queryOrders } from './mock-query.ts';

type Server = ReturnType<typeof createMockServer<OrderDetail>>;
type Reads = Pick<OrdersClient, 'list' | 'get' | 'exportCsv'>;

function reads({ visible, answer, onRow }: Server, now: () => Date): Reads {
  return {
    list: (input) =>
      answer(() => {
        const query = orderListQuerySchema.safeParse(input);
        if (!query.success) return failed('refused');
        return succeeded(queryOrders(visible(), query.data, now()));
      }),
    get: (orderId) => answer(() => onRow(orderId, (row) => ({ row, data: structuredClone(row) }))),
    exportCsv: (input) =>
      answer(() => {
        const query = orderExportQuerySchema.safeParse(input);
        if (!query.success) return failed('refused');
        const all = { ...query.data, page: 1, pageSize: Number.MAX_SAFE_INTEGER };
        return succeeded(ordersCsv(queryOrders(visible(), all, now()).items));
      }),
  };
}

function changes({ answer, onRow }: Server, now: () => Date): Omit<OrdersClient, keyof Reads> {
  return {
    cancel: (orderId, input) =>
      answer(() => {
        const request = cancelOrderRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        return onRow<CancelOrderResponse, CancelRefusal>(orderId, (row) => {
          const result = cancelled(row, request.data, now());
          if (!result) return { refused: 'refund_too_high' };
          return { row: result.order, data: result.answer };
        });
      }),
    updatePickup: (orderId, input) =>
      answer(() => {
        const change = pickupRequestSchema.safeParse(input);
        if (!change.success) return failed('refused');
        return onRow<PickupResponse, PickupRefusal>(orderId, (row) => {
          if (change.data.updatedAt !== row.updatedAt) return { refused: 'version_conflict' };
          const next = withPickup(row, change.data, now());
          return { row: next, data: { ...change.data, updatedAt: next.updatedAt } };
        });
      }),
    // Nothing is sent from sample data, and the answer says so.
    resendVoucher: (orderId) =>
      answer(() => onRow(orderId, (row) => ({ row, data: { sent: false } }))),
    addNote: (orderId, input) =>
      answer(() => {
        const note = orderNoteRequestSchema.safeParse(input);
        if (!note.success) return failed('refused');
        return onRow(orderId, (row) => ({
          row: withNote(row, note.data.text, now()),
          data: { ok: true },
        }));
      }),
  };
}

export function createMockOrdersClient(options: MockOptions = {}): OrdersClient {
  const now = options.now ?? (() => new Date());
  const server = createMockServer(createOrderFixtures(now()), options);
  return { ...reads(server, now), ...changes(server, now) };
}
