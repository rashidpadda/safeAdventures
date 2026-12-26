/**
 * Invented orders for the mock bookings client. Dates are counted from `now`, so "upcoming" and
 * "completed" stay true whenever the screens are opened.
 */
import { extractVatMinor, gulfDate, type OrderDetail } from '@safeadventures/shared';

const DAY = 24 * 60 * 60 * 1000;
const ADULT_MINOR = 12900;
const CHILD_MINOR = 9900;

interface Seed {
  name?: string;
  status?: OrderDetail['status'];
  paymentMode?: OrderDetail['paymentMode'];
  /** Trip dates, in days from today. */
  trips?: number[];
  adults?: number;
  children?: number;
  pickup?: string;
  requests?: string;
  hasPriceLines?: boolean;
}

/** The first orders are the special cases; the rest fill more than one page. */
const SPECIAL: Seed[] = [
  { trips: [3, 4], adults: 2, children: 1, requests: 'Child seat, please' },
  { paymentMode: 'pay_on_arrival', trips: [1] },
  { status: 'pending_payment', trips: [6] },
  { status: 'failed', trips: [6] },
  { status: 'cancelled', paymentMode: 'pay_on_arrival', trips: [2] },
  { status: 'refunded', trips: [5] },
  { status: 'paid', trips: [8], hasPriceLines: false },
  { pickup: '', trips: [2] },
  {
    name: 'Test Guest With An Exceptionally Long Family Name Von Der Sample-Testington The Third',
    pickup: 'Test Grand Resort and Residences, Tower Nine, North Entrance Beside The Fountain',
  },
  { name: 'ضيف تجريبي', pickup: 'فندق تجريبي', requests: 'بدون لحم من فضلك' },
  { name: '=Test Formula Guest', trips: [-3], hasPriceLines: false },
  { trips: [-10], hasPriceLines: false },
];
const SEEDS: Seed[] = [
  ...SPECIAL,
  ...Array.from({ length: 24 }, (_, index) => ({ trips: [(index % 9) - 4] })),
];

const hex = (value: number) => value.toString(16).padStart(24, '0');

function paymentStateOf(status: OrderDetail['status'], isCash: boolean) {
  if (status === 'pending_payment') return 'requires_action';
  if (status === 'failed') return 'failed';
  if (status === 'cancelled') return isCash ? 'cancelled' : 'paid';
  if (status === 'refunded' || status === 'partially_refunded') return status;
  return isCash ? 'due' : 'paid';
}

function itemsOf(seed: Seed, index: number, now: Date): OrderDetail['items'] {
  const adult = seed.adults ?? (index % 3) + 1;
  const child = seed.children ?? 0;
  return (seed.trips ?? [(index % 7) + 1]).map((offset, position) => {
    const date = gulfDate(new Date(now.getTime() + offset * DAY));
    const start = new Date(`${date}T14:30:00+04:00`);
    const lineTotalMinor = adult * ADULT_MINOR + child * CHILD_MINOR;
    const lines = [
      { label: 'Adult', quantity: adult, unitMinor: ADULT_MINOR },
      { label: 'Child', quantity: child, unitMinor: CHILD_MINOR },
    ].filter((line) => line.quantity > 0);
    return {
      id: `item-${index + 1}-${position + 1}`,
      productId: hex(9000 + position),
      title: position === 0 ? 'Test Evening Safari' : 'Test Balloon Flight',
      variant: position === 0 ? 'Standard' : 'Private',
      date,
      slot: position === 0 ? '14:30' : '05:00',
      pax: { adult, child, infant: 0 },
      addons: position === 0 && index === 0 ? [{ name: 'Test quad bike', quantity: 1 }] : [],
      lineTotalMinor,
      ...(seed.hasPriceLines === false
        ? {}
        : {
            priceLines: lines.map((line) => ({
              ...line,
              totalMinor: line.quantity * line.unitMinor,
            })),
          }),
      cancellationKind: 'free_until_hours' as const,
      freeCancellationUntil: new Date(start.getTime() - DAY).toISOString(),
    };
  });
}

function orderOf(seed: Seed, index: number, now: Date): OrderDetail {
  const number = String(index + 1).padStart(2, '0');
  const bookedAt = new Date(now.getTime() - (index + 1) * 3 * 60 * 60 * 1000).toISOString();
  const status = seed.status ?? 'confirmed';
  const paymentMode = seed.paymentMode ?? 'online';
  const isCash = paymentMode === 'pay_on_arrival';
  const items = itemsOf(seed, index, now);
  const totalMinor = items.reduce((sum, item) => sum + item.lineTotalMinor, 0);
  const paymentState = paymentStateOf(status, isCash);
  const name = seed.name ?? `Test Guest ${number}`;
  return {
    id: hex(index + 1),
    reference: `SA-TEST00${number}`,
    bookedAt,
    updatedAt: bookedAt,
    status,
    source: 'web',
    paymentMode,
    paymentState,
    currency: 'AED',
    pickup: seed.pickup ?? `Test Hotel ${number}`,
    requests: seed.requests ?? '',
    contact: { name, email: `guest${number}@example.test`, phone: `+0000000000${number}` },
    travellers: [{ firstName: 'Test', lastName: `Guest ${number}`, isLead: true }],
    items,
    totals: {
      subtotalMinor: totalMinor,
      discountMinor: 0,
      taxMinor: extractVatMinor(totalMinor),
      totalMinor,
    },
    refundedMinor: status === 'refunded' ? totalMinor : 0,
    pendingRefundMinor: 0,
    cancelReason: status === 'cancelled' || status === 'refunded' ? 'Sample reason' : null,
    payments: [
      {
        id: hex(5000 + index),
        provider: isCash ? 'pay_on_arrival' : 'stripe',
        status: paymentState,
        amountMinor: totalMinor,
        createdAt: bookedAt,
      },
    ],
    vouchers:
      status === 'confirmed'
        ? items.map((item) => ({ code: `TEST-${item.id}`, itemId: item.id }))
        : [],
    notes:
      index === 0
        ? [{ createdAt: bookedAt, text: 'Sample note', author: 'staff01@example.test' }]
        : [],
    history: [],
    customer: { bookings: 1, spendMinor: totalMinor, firstBookedAt: bookedAt },
  };
}

/** A fresh set each call, so changes made through one client never leak into another. */
export function createOrderFixtures(now: Date): OrderDetail[] {
  return SEEDS.map((seed, index) => orderOf(seed, index, now));
}
