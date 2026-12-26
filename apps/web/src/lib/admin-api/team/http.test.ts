import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createHttpTeamClient } from './http.ts';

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

const client = createHttpTeamClient();
const invitation = {
  email: 'new@example.test',
  name: 'Test Member',
  staffRole: 'finance' as const,
};

test('each call uses the route and method the API declares', async () => {
  answers(500, {});

  await client.list();
  await client.invite(invitation);
  await client.update('a/b', { isActive: false });

  assert.deepEqual(sent, [
    { method: 'GET', url: '/v1/admin/team', body: undefined },
    { method: 'POST', url: '/v1/admin/team/invite', body: invitation },
    { method: 'PATCH', url: '/v1/admin/team/a%2Fb', body: { isActive: false } },
  ]);
});

test('the refusals the screen words come through by name', async () => {
  for (const reason of ['email_taken', 'own_account', 'last_owner']) {
    const code = reason.toUpperCase();
    answers(409, { statusCode: 409, code, message: code });

    const result = await client.update('m1', { isActive: false });

    assert.deepEqual(result, { ok: false, error: 'refused', reason });
  }
});
