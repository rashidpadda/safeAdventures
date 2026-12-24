import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paymentListSchema, type PaymentRow } from '@safeadventures/shared';
import { createMockPaymentsClient } from './mock.ts';

const client = (options: { isProviderDown?: () => boolean } = {}) =>
  createMockPaymentsClient({ delayMs: 0, scenario: () => 'normal', ...options });
const KEY = '7f0c2a51-9a53-4a0e-8d2b-0c7c2f4b5e11';

async function list(api: ReturnType<typeof client>, query = {}) {
  const result = await api.list(query);
  assert.ok(result.ok);
  return paymentListSchema.parse(result.data);
}
const paidRow = async (api: ReturnType<typeof client>): Promise<PaymentRow> => {
  const row = (await list(api, { status: 'paid', pageSize: 100 })).items.find(
    (entry) => entry.provider === 'stripe' && entry.type === 'payment',
  );
  assert.ok(row);
  return row;
};

test('the list is paged, newest first, with totals over every matching row', async () => {
  const first = await list(client());
  assert.equal(first.items.length, 25);
  assert.ok(first.total > 25);
  const [newest, next] = first.items;
  assert.ok(newest && next && newest.createdAt >= next.createdAt);
  const second = await list(client(), { page: 2 });
  assert.deepEqual(second.totals, first.totals);
  const refunds = await list(client(), { type: 'refund' });
  assert.ok(refunds.items.every((row) => row.type === 'refund'));
  assert.equal(refunds.totals.refundedMinor, first.totals.refundedMinor);
  assert.equal(refunds.totals.collectedMinor, 0);
});

test('a part refund adds a refund row and marks the payment', async () => {
  const api = client();
  const row = await paidRow(api);
  const result = await api.refund(row.orderId, {
    amountMinor: 1000,
    reason: 'Late pickup',
    idempotencyKey: KEY,
  });
  assert.deepEqual(result, {
    ok: true,
    data: { refundedMinor: 1000, paymentState: 'partially_refunded' },
  });
  const after = await list(api, { pageSize: 100 });
  const own = after.items.filter((entry) => entry.orderId === row.orderId);
  assert.ok(own.some((entry) => entry.type === 'refund' && entry.amountMinor === 1000));
});

test('the same request twice refunds once', async () => {
  const api = client();
  const row = await paidRow(api);
  const request = { amountMinor: 1000, reason: 'x', idempotencyKey: KEY };
  const first = await api.refund(row.orderId, request);
  assert.deepEqual(await api.refund(row.orderId, request), first);
});

test('refunds never pass what was paid, and a failed provider changes nothing', async () => {
  const api = client();
  const row = await paidRow(api);
  const tooMuch = { amountMinor: row.amountMinor + 1, reason: 'x', idempotencyKey: KEY };
  assert.deepEqual(await api.refund(row.orderId, tooMuch), {
    ok: false,
    error: 'refused',
    reason: 'over_refundable',
  });
  const down = client({ isProviderDown: () => true });
  const before = await list(down);
  const other = await paidRow(down);
  const failedRefund = await down.refund(other.orderId, {
    amountMinor: 100,
    reason: 'x',
    idempotencyKey: KEY,
  });
  assert.deepEqual(failedRefund, { ok: false, error: 'refused', reason: 'provider_failed' });
  assert.deepEqual(await list(down), before);
});

test('the export holds every matching row with its VAT, safely quoted', async () => {
  const api = client();
  const result = await api.exportCsv({ type: 'payment' });
  assert.ok(result.ok);
  const lines = result.data.trim().split('\r\n');
  assert.match(lines[0] ?? '', /"VAT AED"/);
  assert.equal(lines.length - 1, (await list(api, { type: 'payment' })).total);
  assert.match(result.data, /"'=Test Formula Guest"/);
});

test('two clicks at once refund once', async () => {
  const api = client();
  const row = await paidRow(api);
  const request = { amountMinor: 1000, reason: 'x', idempotencyKey: KEY };
  await Promise.all([api.refund(row.orderId, request), api.refund(row.orderId, request)]);
  const refunds = (await list(api, { type: 'refund', pageSize: 100 })).items;
  assert.equal(refunds.filter((entry) => entry.orderId === row.orderId).length, 1);
});

test('each payment says what is left to refund; money not yet taken has nothing', async () => {
  const api = client();
  const row = await paidRow(api);
  assert.equal(row.refundableMinor, row.amountMinor);
  await api.refund(row.orderId, { amountMinor: 1000, reason: 'x', idempotencyKey: KEY });
  const items = (await list(api, { pageSize: 100 })).items;
  const after = items.find((entry) => entry.id === row.id);
  assert.equal(after?.refundableMinor, row.amountMinor - 1000);
  const due = items.find((entry) => entry.status === 'due');
  assert.ok(due);
  assert.equal(due.refundableMinor, 0);
  assert.ok(items.filter((entry) => entry.type === 'refund').every((r) => r.refundableMinor === 0));
});

test('the export sums to the truth: refunds negative, no VAT on money not taken', async () => {
  const api = client();
  const result = await api.exportCsv({});
  assert.ok(result.ok);
  const rows = result.data
    .trim()
    .split('\r\n')
    .slice(1)
    .map((line) => line.slice(1, -1).split('","'));
  const refunds = rows.filter((row) => row[4] === 'refund');
  assert.ok(refunds.length > 0);
  // A negative amount must stay a number, not text behind an apostrophe.
  assert.ok(refunds.every((row) => /^-\d+\.\d{2}$/.test(row[5] ?? '') && row[6]?.startsWith('-')));
  const untaken = rows.filter((row) => ['due', 'failed', 'cancelled'].includes(row[7] ?? ''));
  assert.ok(untaken.length > 0 && untaken.every((row) => row[6] === ''));
});

test('a booking can be looked up by its reference', async () => {
  const api = client();
  const row = await paidRow(api);
  const found = await list(api, { q: row.reference, pageSize: 100 });
  assert.ok(found.items.length > 0);
  assert.ok(found.items.every((entry) => entry.reference === row.reference));
});

test('the forced empty state lists nothing', async () => {
  const api = createMockPaymentsClient({ delayMs: 0, scenario: () => 'empty' });
  assert.equal((await list(api)).total, 0);
});
