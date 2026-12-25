import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  cancelOrderResponseSchema,
  orderDetailSchema,
  orderListSchema,
  orderNoteResponseSchema,
  pickupResponseSchema,
  resendVoucherResponseSchema,
} from '@safeadventures/shared';
import type { ClientResult } from '../client-result.ts';
import { createMockOrdersClient } from './mock.ts';
import type { MockScenario } from '../mock-scenario.ts';

const now = () => new Date('2027-01-10T08:00:00Z');
const client = (scenario: MockScenario = 'normal') =>
  createMockOrdersClient({ now, delayMs: 0, scenario: () => scenario });

function data<Data>(result: ClientResult<Data, string>): Data {
  assert.ok(result.ok, result.ok ? '' : result.error);
  return result.data;
}

async function orderWith(orders: ReturnType<typeof client>, reference: string) {
  const list = data(await orders.list({ q: reference }));
  return data(await orders.get(list.items[0]?.id ?? ''));
}

test('every answer follows the contract', async () => {
  const orders = client();
  const list = data(await orders.list({}));
  const id = list.items[0]?.id ?? '';
  orderListSchema.parse(list);
  orderDetailSchema.parse(data(await orders.get(id)));
  const { updatedAt } = data(await orders.get(id));
  const change = { pickup: 'P', requests: '', updatedAt };
  pickupResponseSchema.parse(data(await orders.updatePickup(id, change)));
  orderNoteResponseSchema.parse(data(await orders.addNote(id, { text: 'Note' })));
  resendVoucherResponseSchema.parse(data(await orders.resendVoucher(id)));
  cancelOrderResponseSchema.parse(data(await orders.cancel(id, { reason: 'R', refundMinor: 0 })));
});

test('a refunded cancellation shows everywhere afterwards', async () => {
  const orders = client();
  const before = data(await orders.list({})).counts;
  const order = await orderWith(orders, 'SA-TEST0001');
  const answer = data(await orders.cancel(order.id, { reason: 'Asked', refundMinor: 10000 }));
  assert.deepEqual(answer, { status: 'refunded', refundMinor: 10000 });
  const after = data(await orders.get(order.id));
  assert.equal(after.refundedMinor, 10000);
  assert.equal(after.cancelReason, 'Asked');
  assert.equal(after.paymentState, 'partially_refunded');
  assert.equal(after.history[0]?.action, 'order.cancel');
  const counts = data(await orders.list({})).counts;
  assert.equal(counts.cancelled, before.cancelled + 1);
  assert.equal(counts.upcoming, before.upcoming - 1);
});

test('money that was never taken, or more than was paid, cannot be refunded', async () => {
  const orders = client();
  const cash = await orderWith(orders, 'SA-TEST0002');
  const card = await orderWith(orders, 'SA-TEST0001');
  for (const [order, refundMinor] of [
    [cash, 1],
    [card, card.totals.totalMinor + 1],
  ] as const) {
    const result = await orders.cancel(order.id, { reason: 'x', refundMinor });
    assert.deepEqual(result, { ok: false, error: 'refused', reason: 'refund_too_high' });
    assert.equal(data(await orders.get(order.id)).status, 'confirmed');
  }
  const answer = data(await orders.cancel(cash.id, { reason: 'x', refundMinor: 0 }));
  assert.deepEqual(answer, { status: 'cancelled', refundMinor: 0 });
});

test('a closed order is left as it is', async () => {
  const orders = client();
  const closed = await orderWith(orders, 'SA-TEST0006');
  const answer = data(await orders.cancel(closed.id, { reason: 'x', refundMinor: 0 }));
  assert.deepEqual(answer, { status: 'refunded', refundMinor: 0 });
  assert.deepEqual(data(await orders.get(closed.id)), closed);
});

test('unknown orders and bodies the contract refuses are errors', async () => {
  const orders = client();
  assert.deepEqual(await orders.get('f'.repeat(24)), { ok: false, error: 'notFound' });
  const id = data(await orders.list({})).items[0]?.id ?? '';
  for (const result of [
    await orders.cancel(id, { reason: '', refundMinor: 0 }),
    await orders.addNote(id, { text: ' ' }),
    await orders.list({ pageSize: 1000 }),
  ]) {
    assert.deepEqual(result, { ok: false, error: 'refused' });
  }
});

test('nothing claims a voucher was really sent', async () => {
  const orders = client();
  const id = data(await orders.list({})).items[0]?.id ?? '';
  assert.deepEqual(data(await orders.resendVoucher(id)), { sent: false });
});

test('the export has every matching order and is safe in a spreadsheet', async () => {
  const csv = data(await client().exportCsv({}));
  const lines = csv.trim().split('\r\n');
  assert.equal(lines.length, 36 + 1);
  assert.ok(csv.startsWith('\uFEFF'), 'so Excel reads Arabic');
  assert.match(csv, /ضيف تجريبي/);
  assert.match(csv, /"'=Test Formula Guest"/);
  assert.equal(
    data(await client().exportCsv({ q: 'nobody' }))
      .trim()
      .split('\r\n').length,
    1,
  );
});

test('the states a screen must show can be forced', async () => {
  assert.deepEqual(await client('error').list({}), { ok: false, error: 'unknown' });
  assert.deepEqual(await client('forbidden').get('x'), { ok: false, error: 'forbidden' });
  assert.deepEqual(await client('signedOut').list({}), { ok: false, error: 'signedOut' });
  assert.equal(data(await client('empty').list({})).total, 0);
  const never = client('loading').list({});
  const winner = await Promise.race([never, new Promise((done) => setTimeout(done, 20, 'still'))]);
  assert.equal(winner, 'still');
});

test('each client starts from fresh data', async () => {
  const first = client();
  const order = await orderWith(first, 'SA-TEST0001');
  await first.cancel(order.id, { reason: 'x', refundMinor: 0 });
  assert.equal((await orderWith(client(), 'SA-TEST0001')).status, 'confirmed');
});

test('a pickup change made on an old version is refused, and nothing is overwritten', async () => {
  let tick = 0;
  const later = () => new Date(Date.parse('2027-01-10T08:00:00Z') + (tick += 1000));
  const orders = createMockOrdersClient({ now: later, delayMs: 0, scenario: () => 'normal' });
  const { id, updatedAt } = await orderWith(orders, 'SA-TEST0001');
  const first = { pickup: 'First hotel', requests: '', updatedAt };
  const saved = data(await orders.updatePickup(id, first));
  assert.notEqual(saved.updatedAt, updatedAt);

  const stale = await orders.updatePickup(id, { ...first, pickup: 'Second hotel' });

  assert.deepEqual(stale, { ok: false, error: 'refused', reason: 'version_conflict' });
  assert.equal(data(await orders.get(id)).pickup, 'First hotel');
  data(await orders.updatePickup(id, { ...first, updatedAt: saved.updatedAt }));
});
