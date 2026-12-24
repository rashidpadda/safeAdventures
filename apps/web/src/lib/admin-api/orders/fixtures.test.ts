import assert from 'node:assert/strict';
import { test } from 'node:test';
import { orderDetailSchema, type OrderDetail } from '@safeadventures/shared';
import { createOrderFixtures } from './fixtures.ts';

const now = new Date('2027-01-10T08:00:00Z');
const orders = createOrderFixtures(now);
const has = (check: (order: OrderDetail) => boolean, what: string) =>
  assert.ok(orders.some(check), what);

test('every sample order is what the API would be allowed to send', () => {
  for (const order of orders) assert.deepEqual(orderDetailSchema.parse(order), order);
});

test('the cases a screen has to handle are all there', () => {
  has((o) => o.paymentMode === 'pay_on_arrival' && o.paymentState === 'due', 'pay on arrival');
  for (const status of ['pending_payment', 'failed', 'cancelled', 'refunded', 'paid'] as const) {
    has((o) => o.status === status, status);
  }
  has((o) => o.items.every((item) => !item.priceLines), 'without price lines');
  has((o) => o.items.some((item) => item.priceLines), 'with price lines');
  has((o) => o.items.length > 1, 'two tours on one booking');
  has((o) => o.contact.name.length > 60, 'a very long name');
  has((o) => /[\u0600-\u06FF]/.test(o.contact.name), 'Arabic text');
  has((o) => o.pickup === '' && o.status === 'confirmed', 'needs a pickup');
  has((o) => o.contact.name.startsWith('='), 'a name a spreadsheet would run as a formula');
  assert.ok(orders.length > 25, 'more than one page');
});

test('the people are obviously invented', () => {
  for (const { contact } of orders) {
    assert.match(contact.email, /@example\.test$/);
    assert.match(contact.phone, /^\+000/);
  }
});

test('references are unique and the money adds up', () => {
  assert.equal(new Set(orders.map((order) => order.reference)).size, orders.length);
  assert.equal(new Set(orders.map((order) => order.id)).size, orders.length);
  for (const order of orders) {
    const lines = order.items.reduce((sum, item) => sum + item.lineTotalMinor, 0);
    assert.equal(order.totals.subtotalMinor, lines, order.reference);
    assert.equal(order.totals.totalMinor, lines - order.totals.discountMinor, order.reference);
    assert.ok(order.refundedMinor <= order.totals.totalMinor, order.reference);
  }
});

test('some trips are today, so the dashboard has departures', () => {
  has((o) => o.status === 'confirmed' && o.items.some((i) => i.date === '2027-01-10'), 'today');
});
