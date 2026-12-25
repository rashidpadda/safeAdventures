import assert from 'node:assert/strict';
import { test } from 'node:test';
import { partnerApplicationListSchema } from '@safeadventures/shared';
import { createMockPartnersClient } from './mock.ts';

const client = () => createMockPartnersClient({ delayMs: 0, scenario: () => 'normal' });
const DECIDED = { ok: false, error: 'refused', reason: 'already_decided' };

async function waiting(api: ReturnType<typeof client>) {
  const result = await api.applications();
  assert.ok(result.ok);
  const found = partnerApplicationListSchema
    .parse(result.data)
    .find((entry) => entry.status === 'pending');
  assert.ok(found);
  return found.id;
}

test('asking for details keeps the application open to a decision', async () => {
  const api = client();
  const id = await waiting(api);
  const asked = await api.decide(id, 'ask', { note: ' Send the licence. ' });
  assert.ok(asked.ok);
  assert.deepEqual([asked.data.status, asked.data.note], ['info_requested', 'Send the licence.']);
  const approved = await api.decide(id, 'approve', {});
  assert.ok(approved.ok);
  assert.equal(approved.data.status, 'approved');
});

test('approve and reject are final, and approving twice is one result', async () => {
  const api = client();
  const id = await waiting(api);
  const first = await api.decide(id, 'approve', {});
  assert.deepEqual(await api.decide(id, 'approve', {}), first);
  assert.deepEqual(await api.decide(id, 'reject', {}), DECIDED);
  assert.deepEqual(await api.decide(id, 'ask', {}), DECIDED);
  assert.deepEqual(await api.decide('f'.repeat(24), 'reject', {}), {
    ok: false,
    error: 'notFound',
  });
});
