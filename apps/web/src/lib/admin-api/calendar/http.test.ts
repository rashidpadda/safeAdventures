import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createHttpCalendarClient } from './http.ts';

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

const client = createHttpCalendarClient();
const PRODUCT = '64b000000000000000000001';

test('each call uses the route and method the API declares', async () => {
  answers(500, {});

  await client.month({ productId: PRODUCT, month: '2027-02' });
  await client.updateDay('2027-02-01', { productId: PRODUCT, isClosed: true });
  await client.previewClose({ from: '2027-02-01', to: '2027-02-02' });
  await client.previewClose({ productId: PRODUCT, from: '2027-02-01', to: '2027-02-02' });
  await client.closeDays({ from: '2027-02-01', to: '2027-02-02', reason: 'Eid' });
  await client.manifest('2027-02-01');

  const base = '/v1/admin/availability';
  assert.deepEqual(
    sent.map(({ method, url }) => `${method} ${url}`),
    [
      `GET ${base}?productId=${PRODUCT}&month=2027-02`,
      `PUT ${base}/2027-02-01`,
      `GET ${base}/close-preview?from=2027-02-01&to=2027-02-02`,
      `GET ${base}/close-preview?productId=${PRODUCT}&from=2027-02-01&to=2027-02-02`,
      `POST ${base}/close`,
      `GET ${base}/2027-02-01/manifest`,
    ],
  );
  assert.deepEqual(sent[1]?.body, { productId: PRODUCT, isClosed: true });
});

test('a capacity under what is taken is refused by name', async () => {
  answers(409, { statusCode: 409, code: 'BELOW_TAKEN', message: 'BELOW_TAKEN' });

  const result = await client.updateDay('2027-02-01', { productId: PRODUCT, isClosed: true });

  assert.deepEqual(result, { ok: false, error: 'refused', reason: 'below_taken' });
});
