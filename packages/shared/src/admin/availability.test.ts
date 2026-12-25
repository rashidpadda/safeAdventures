import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  availabilityDaySchema,
  availabilityMonthSchema,
  availabilityQuerySchema,
  closeDaysRequestSchema,
  closeDaysResponseSchema,
  closePreviewQuerySchema,
  manifestSchema,
  updateDayRequestSchema,
} from './availability';
import { assertContract } from './contract-checks.test';

const ID = '64b000000000000000000001';
const day = {
  date: '2027-01-10',
  isClosed: true,
  reason: 'Weather',
  note: 'Road works, leave early.',
  slots: [
    {
      variantId: ID,
      slot: '14:30',
      unit: 'seats',
      capacity: 40,
      booked: 6,
      held: 0,
      partnerHold: 4,
    },
  ],
};

test('a month of availability is strict', () => {
  assertContract(availabilityMonthSchema, [day], ['reason', 'note']);
  assertContract(availabilityDaySchema, day, ['reason', 'note']);
  assert.deepEqual(availabilityQuerySchema.parse({ productId: ID, month: '2027-01' }), {
    productId: ID,
    month: '2027-01',
  });
  assert.equal(
    availabilityQuerySchema.safeParse({ productId: ID, month: '2027-13' }).success,
    false,
  );
});

test('a day update changes something', () => {
  assertContract(
    updateDayRequestSchema,
    {
      productId: ID,
      isClosed: false,
      reason: 'Reopened',
      slots: [{ variantId: ID, slot: '14:30', capacity: 30 }],
    },
    ['isClosed', 'reason', 'slots'],
  );
  assert.equal(updateDayRequestSchema.safeParse({ productId: ID }).success, false);
});

test('closing days needs a reason and a forward range, and lists the bookings', () => {
  assertContract(
    closeDaysRequestSchema,
    { productId: ID, from: '2027-01-10', to: '2027-01-12', reason: 'Storm' },
    ['productId'],
  );
  assert.equal(
    closeDaysRequestSchema.safeParse({ from: '2027-01-12', to: '2027-01-10', reason: 'x' }).success,
    false,
  );
  assertContract(closeDaysResponseSchema, {
    closedDays: 3,
    bookings: [{ orderId: ID, reference: 'SA-TEST0001', date: '2027-01-10', guests: 2 }],
  });
});

test('the manifest is strict', () => {
  assertContract(manifestSchema, [
    {
      orderId: ID,
      reference: 'SA-TEST0001',
      guestName: 'Test Guest 01',
      phone: '+000000000000',
      title: 'Test Safari',
      variant: 'Standard',
      slot: '14:30',
      pax: { adult: 2, child: 0, infant: 0 },
      pickup: 'Test Hotel',
    },
  ]);
});

test('the reason for closing is 1 to 200 characters; a day update may clear it', () => {
  const close = (reason: string) =>
    closeDaysRequestSchema.safeParse({ from: '2027-01-10', to: '2027-01-10', reason }).success;
  assert.equal(close('x'.repeat(200)), true);
  for (const reason of ['', '   ', 'x'.repeat(201)]) assert.equal(close(reason), false);
  assert.ok(
    updateDayRequestSchema.safeParse({ productId: ID, isClosed: false, reason: null }).success,
  );
});

test('changing or clearing only the reason is a change', () => {
  for (const reason of [null, 'Camp maintenance']) {
    assert.ok(updateDayRequestSchema.safeParse({ productId: ID, reason }).success, String(reason));
  }
});

test('a day update changes seats or a partner hold, slot by slot, or the note', () => {
  const slot = { variantId: ID, slot: '14:30' };
  const update = (change: object) => updateDayRequestSchema.safeParse({ productId: ID, ...change });
  assert.ok(update({ slots: [{ ...slot, partnerHold: 4 }] }).success);
  assert.ok(update({ note: 'Leave early.' }).success);
  assert.ok(update({ note: null }).success);
  assert.equal(update({ slots: [slot] }).success, false);
  assert.equal(update({ slots: [{ ...slot, capacity: -1 }] }).success, false);
  assert.equal(update({ note: 'x'.repeat(501) }).success, false);
});

test('a closing is previewed by a read; the write takes no preview flag', () => {
  const range = { from: '2027-01-10', to: '2027-01-12' };
  assert.ok(closePreviewQuerySchema.safeParse(range).success);
  assert.equal(
    closePreviewQuerySchema.safeParse({ from: range.to, to: range.from }).success,
    false,
  );
  const flagged = { ...range, reason: 'Storm', isPreview: true };
  assert.equal(closeDaysRequestSchema.safeParse(flagged).success, false);
});
