import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { z } from 'zod';
import { httpRequest, httpText } from './http-request.ts';

const schema = z.object({ name: z.string() }).strict();
const realFetch = globalThis.fetch;
let calls: { url: string; init?: RequestInit }[] = [];

/** Every request gets this answer; the session refresh it may trigger is refused. */
function answers(status: number, body: unknown) {
  calls = [];
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === '/v1/auth/refresh') return new Response('{}', { status: 401 });
    calls.push({ url, init });
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  };
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

const refusal = (statusCode: number, code: string) => ({ statusCode, code, message: code });

test('an answer that fits the schema is the data', async () => {
  answers(200, { name: 'Dune drive' });

  const result = await httpRequest('/v1/admin/things/1', schema);

  assert.deepEqual(result, { ok: true, data: { name: 'Dune drive' } });
});

test('a body is sent as JSON with the method given, and the cookies', async () => {
  answers(201, { name: 'New' });

  await httpRequest('/v1/admin/things', schema, { method: 'POST', body: { name: 'New' } });

  const init = calls[0].init;
  assert.equal(init?.method, 'POST');
  assert.equal(init?.body, '{"name":"New"}');
  assert.equal(init?.credentials, 'include');
  assert.equal(new Headers(init?.headers).get('content-type'), 'application/json');
});

for (const [status, error] of [
  [401, 'signedOut'],
  [403, 'forbidden'],
  [404, 'notFound'],
  [500, 'unknown'],
  [502, 'unknown'],
] as const) {
  test(`${status} is ${error}`, async () => {
    answers(status, refusal(status, 'ANY'));

    assert.deepEqual(await httpRequest('/v1/admin/things', schema), { ok: false, error });
  });
}

for (const status of [400, 409, 413, 422, 429]) {
  test(`${status} is refused: nothing changed`, async () => {
    answers(status, refusal(status, 'SOMETHING_ELSE'));

    const result = await httpRequest('/v1/admin/things', schema, {
      reasons: ['below_taken'],
    });

    assert.deepEqual(result, { ok: false, error: 'refused', reason: undefined });
  });
}

test('a refusal the screen can explain comes with its reason, as the contract spells it', async () => {
  answers(409, refusal(409, 'BELOW_TAKEN'));

  const result = await httpRequest('/v1/admin/things', schema, { reasons: ['below_taken'] });

  assert.deepEqual(result, { ok: false, error: 'refused', reason: 'below_taken' });
});

test('an answer that cannot be trusted is unknown, never success', async () => {
  for (const body of [{ name: 1 }, { name: 'x', extra: true }, 'not json', '']) {
    answers(200, body);

    const result = await httpRequest('/v1/admin/things', schema);

    assert.deepEqual(result, { ok: false, error: 'unknown' }, JSON.stringify(body));
  }
});

test('no answer at all is unknown', async () => {
  globalThis.fetch = async () => {
    throw new TypeError('offline');
  };

  const result = await httpRequest('/v1/admin/things', schema);

  assert.deepEqual(result, { ok: false, error: 'unknown' });
});

test('a stale version is a refusal the screen can name', async () => {
  answers(409, refusal(409, 'VERSION_CONFLICT'));

  const result = await httpRequest('/v1/admin/things', schema, { reasons: ['version_conflict'] });

  assert.deepEqual(result, { ok: false, error: 'refused', reason: 'version_conflict' });
});

test('a text answer keeps its byte order mark, which Excel needs', async () => {
  answers(200, '\uFEFF"Name"\r\n');

  assert.deepEqual(await httpText('/v1/admin/things/export.csv'), {
    ok: true,
    data: '\uFEFF"Name"\r\n',
  });
});

test('a text answer that fails is reported like any other', async () => {
  answers(422, refusal(422, 'EXPORT_TOO_LARGE'));

  assert.deepEqual(await httpText('/v1/admin/things/export.csv'), {
    ok: false,
    error: 'refused',
    reason: undefined,
  });
});
