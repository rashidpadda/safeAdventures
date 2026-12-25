import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createHttpOrdersClient } from './http.ts';

const realFetch = globalThis.fetch;
const sent: { method: string; url: string; body?: unknown }[] = [];

function answers(status: number, body: string) {
  sent.length = 0;
  globalThis.fetch = async (input, init) => {
    const request = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    sent.push({ method: init?.method ?? 'GET', url: String(input), body: request });
    return new Response(body, { status });
  };
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

const client = createHttpOrdersClient();
const refusal = (code: string) => JSON.stringify({ statusCode: 409, code, message: code });

test('the list sends only the filters that are set', async () => {
  answers(500, '{}');

  await client.list({
    tab: 'upcoming',
    page: 2,
    q: 'Noor & co',
    productId: undefined,
    tripFrom: '',
  });

  assert.equal(sent[0].url, '/v1/admin/orders?tab=upcoming&page=2&q=Noor+%26+co');
});

test('the export asks for the file with the same filters', async () => {
  answers(200, '\uFEFF"Reference"\r\n');

  const result = await client.exportCsv({ tab: 'all' });

  assert.deepEqual(result, { ok: true, data: '\uFEFF"Reference"\r\n' });
  assert.equal(sent[0].url, '/v1/admin/orders/export.csv?tab=all');
});

test('each call uses the route and method the API declares', async () => {
  answers(500, '{}');
  const at = '2027-01-02T03:04:05.000Z';

  await client.get('a/b');
  await client.cancel('o1', { reason: 'Storm', refundMinor: 0 });
  await client.updatePickup('o1', { pickup: 'Marina', requests: '', updatedAt: at });
  await client.resendVoucher('o1');
  await client.addNote('o1', { text: 'Called' });

  assert.deepEqual(sent, [
    { method: 'GET', url: '/v1/admin/orders/a%2Fb', body: undefined },
    {
      method: 'POST',
      url: '/v1/admin/orders/o1/cancel',
      body: { reason: 'Storm', refundMinor: 0 },
    },
    {
      method: 'PATCH',
      url: '/v1/admin/orders/o1/pickup',
      body: { pickup: 'Marina', requests: '', updatedAt: at },
    },
    { method: 'POST', url: '/v1/admin/orders/o1/voucher/resend', body: {} },
    { method: 'POST', url: '/v1/admin/orders/o1/notes', body: { text: 'Called' } },
  ]);
});

test('the refusals the screens word come through by name', async () => {
  answers(409, refusal('REFUND_TOO_HIGH'));
  assert.deepEqual(await client.cancel('o1', { reason: 'x', refundMinor: 1 }), {
    ok: false,
    error: 'refused',
    reason: 'refund_too_high',
  });

  answers(409, refusal('VERSION_CONFLICT'));
  const stale = await client.updatePickup('o1', { pickup: '', requests: '', updatedAt: 'x' });
  assert.deepEqual(stale, { ok: false, error: 'refused', reason: 'version_conflict' });
});

test('each reason a cancel can be refused for comes through by name', async () => {
  for (const code of ['CANCEL_IN_PROGRESS', 'ORDER_CLOSED', 'PROVIDER_FAILED']) {
    answers(409, refusal(code));

    const result = await client.cancel('o1', { reason: 'x', refundMinor: 0 });

    assert.deepEqual(result, { ok: false, error: 'refused', reason: code.toLowerCase() });
  }
});
