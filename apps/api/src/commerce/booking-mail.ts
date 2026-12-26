import { formatMoney } from '@safeadventures/shared';

export interface MailedOrder {
  email: string;
  reference: string;
  status: string;
  contact: { name: string };
  items: { title: { en: string }; date: string; slot: string }[];
  totals: { totalMinor: number };
}

/** The confirmation a guest is sent after checkout, and again when staff resend the vouchers. */
export function bookingMail(
  order: MailedOrder,
  vouchers: readonly { code: string }[],
  paymentStatus: 'paid' | 'due',
) {
  const total = formatMoney(order.totals.totalMinor, 'AED', 'en');
  // A code can cover the whole booking: then no money was taken and none is due.
  const isFree = order.totals.totalMinor === 0;
  const owed =
    paymentStatus === 'due'
      ? `Total to pay on the day ${total} (cash or card)`
      : `Total paid ${total}`;
  const awaiting = `${isFree ? 'Booking' : 'Payment'} received. Awaiting confirmation.`;
  return {
    to: order.email,
    name: order.contact.name,
    reference: order.reference,
    total: isFree ? 'Nothing to pay' : owed,
    lines: [
      ...order.items.map((item) => `${item.title.en} · ${item.date} ${item.slot}`),
      ...vouchers.map((voucher) => `Voucher ${voucher.code}`),
    ],
    heading: order.status === 'confirmed' ? 'You are booked.' : awaiting,
    preview: `safeAdventures ${order.reference}`,
  };
}
