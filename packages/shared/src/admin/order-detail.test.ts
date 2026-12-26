import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import { orderDetailSchema } from './order-detail';

const ID = '64b000000000000000000001';
const at = '2027-01-02T09:30:00.000Z';
const sample = {
  id: ID,
  reference: 'SA-TEST0001',
  bookedAt: at,
  updatedAt: at,
  status: 'confirmed',
  source: 'web',
  paymentMode: 'online',
  paymentState: 'paid',
  currency: 'AED',
  promoCode: 'TEST10',
  pickup: 'Test Hotel',
  requests: '',
  contact: { name: 'Test Guest 01', email: 'guest01@example.test', phone: '+000000000000' },
  travellers: [{ firstName: 'Test', lastName: 'Guest', isLead: true }],
  items: [
    {
      id: 'item-1',
      productId: ID,
      title: 'Test Safari',
      variant: 'Standard',
      date: '2027-01-10',
      slot: '14:30',
      pax: { adult: 2, child: 1, infant: 0 },
      addons: [{ name: 'Test extra', quantity: 1 }],
      lineTotalMinor: 38700,
      priceLines: [{ label: 'Adult', quantity: 2, unitMinor: 12900, totalMinor: 25800 }],
      cancellationKind: 'free_until_hours',
      freeCancellationUntil: '2027-01-09T10:30:00.000Z',
    },
  ],
  totals: { subtotalMinor: 38700, discountMinor: 0, taxMinor: 1843, totalMinor: 38700 },
  refundedMinor: 0,
  pendingRefundMinor: 0,
  cancelReason: null,
  payments: [{ id: ID, provider: 'stripe', status: 'paid', amountMinor: 38700, createdAt: at }],
  vouchers: [{ code: 'V-TEST', itemId: 'item-1' }],
  notes: [{ createdAt: at, text: 'Called the guest', author: 'staff01@example.test' }],
  history: [{ createdAt: at, actorName: 'Test Staff 01', action: 'order.note' }],
  customer: { bookings: 2, spendMinor: 77400, firstBookedAt: at },
};

test('the order detail is strict and its amounts are whole', () => {
  assertContract(orderDetailSchema, sample, ['promoCode', 'items.priceLines']);
});

test('a booking that cannot be cancelled for free has no deadline', () => {
  const items = sample.items.map((item) => ({
    ...item,
    cancellationKind: 'non_refundable',
    freeCancellationUntil: null,
  }));
  assert.ok(orderDetailSchema.safeParse({ ...sample, items }).success);
});
