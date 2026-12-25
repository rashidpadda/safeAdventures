import type { Order } from '../schemas';

export interface PresentableOrder {
  _id: unknown;
  reference: string;
  email: string;
  status: string;
  items: unknown[];
  totals: Order['totals'];
  contact: Order['contact'];
  travellers: Order['travellers'];
  pickup: string;
  requests: string;
  currency: string;
  paymentMode?: string;
}

/** A booking as the guest who made it reads it. */
export function presentOrder(
  order: PresentableOrder,
  vouchers: { code: string; qrData: string }[],
) {
  return {
    id: String(order._id),
    reference: order.reference,
    email: order.email,
    status: order.status,
    items: order.items,
    totals: order.totals,
    contact: order.contact,
    travellers: order.travellers,
    pickup: order.pickup,
    requests: order.requests,
    currency: order.currency,
    paymentMode: order.paymentMode ?? 'online',
    vouchers,
  };
}
