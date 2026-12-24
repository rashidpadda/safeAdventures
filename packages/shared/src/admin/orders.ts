/** Order rules the admin screens and, from task P3, the API share. */
export const ORDER_STATUSES = [
  'pending_payment',
  'paid',
  'confirmed',
  'failed',
  'cancelled',
  'refunded',
  'partially_refunded',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Where a booking came from. The website is the only channel today (PHASE2_PLAN, OQ15). */
export const ORDER_SOURCES = ['web'] as const;
export const PAYMENT_MODES = ['online', 'pay_on_arrival'] as const;
export const PAYMENT_PROVIDERS = ['stripe', 'pay_on_arrival', 'dev'] as const;
export const PAYMENT_STATUSES = [
  'requires_action',
  'due',
  'paid',
  'failed',
  'cancelled',
  'refunded',
  'partially_refunded',
] as const;

/** `cancel`: no money has been taken. `cancelAndRefund`: the whole payment goes back. */
export type CancelAction = 'cancel' | 'cancelAndRefund';

/** Mirrors `booking.cancel` in the API. A new status does not compile until it is listed here. */
const CANCEL_ACTIONS: Record<OrderStatus, CancelAction | null> = {
  pending_payment: 'cancel',
  failed: 'cancel',
  paid: 'cancelAndRefund',
  confirmed: 'cancelAndRefund',
  cancelled: null,
  refunded: null,
  partially_refunded: null,
};

const isOrderStatus = (status: string): status is OrderStatus =>
  (ORDER_STATUSES as readonly string[]).includes(status);

/** What staff may do with an order. Null for closed orders and for statuses not listed above. */
export function cancelActionFor(status: string): CancelAction | null {
  return isOrderStatus(status) ? CANCEL_ACTIONS[status] : null;
}
