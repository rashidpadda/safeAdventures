import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createHttpPaymentsClient } from './http.ts';

const realFetch = globalThis.fetch;
const sent: { method: string; url: string; body?: unknown }[] = [];

function answers(status: number, body: unknown) {
  sent.length = 0;
  globalThis.fetch = async (input, init) => {
    const request = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    sent.push({ method: init?.method ?? 'GET', url: String(input), body: request });
    return new Response(JSON.stringify(body), { status });
  };
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

const client = createHttpPaymentsClient();
const refund = {
  amountMinor: 500,
  reason: 'Late pickup',
  idempotencyKey: '3b241101-e2bb-4255-8caf-4136c566a962',
};

test('each call uses the route and method the API declares, without empty filters', async () => {
  answers(500, {});

  await client.list({ type: 'refund', q: '', page: 2 });
  await client.exportCsv({ status: undefined, from: '2027-01-01' });
  await client.refund('a/b', refund);

  assert.deepEqual(sent, [
    { method: 'GET', url: '/v1/admin/payments?type=refund&page=2', body: undefined },
    { method: 'GET', url: '/v1/admin/payments/export.csv?from=2027-01-01', body: undefined },
    { method: 'POST', url: '/v1/admin/orders/a%2Fb/refunds', body: refund },
  ]);
});

const failing = async (status: number, code: string) => {
  answers(status, { statusCode: status, code, message: code });
  return client.refund('o1', refund);
};

test('a refusal means nothing was refunded', async () => {
  for (const reason of ['over_refundable', 'provider_failed']) {
    assert.deepEqual(await failing(409, reason.toUpperCase()), {
      ok: false,
      error: 'refused',
      reason,
    });
  }
});

test('money that may still be moving is unknown, never refused', async () => {
  for (const [status, code] of [
    [409, 'REFUND_IN_PROGRESS'],
    [409, 'CANCEL_IN_PROGRESS'],
    [502, 'PROVIDER_UNCONFIRMED'],
    [409, 'REFUND_RECONCILED'],
  ] as const) {
    assert.deepEqual(await failing(status, code), { ok: false, error: 'unknown' }, code);
  }
});
