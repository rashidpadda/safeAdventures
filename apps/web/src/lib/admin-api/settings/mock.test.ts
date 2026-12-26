import assert from 'node:assert/strict';
import { test } from 'node:test';
import { auditListSchema, businessSettingsSchema } from '@safeadventures/shared';
import { createMockSettingsClient } from './mock.ts';

const client = () => createMockSettingsClient({ delayMs: 0, scenario: () => 'normal' });

async function read(api: ReturnType<typeof client>) {
  const result = await api.get();
  assert.ok(result.ok);
  return result.data;
}

test('the sample document has valid business fields, with some still to fill in', async () => {
  const site = await read(client());
  assert.ok(businessSettingsSchema.safeParse(site.business).success);
  assert.equal(site.business.licenceNo, '');
  assert.ok(site.contact.email.endsWith('@example.test'));
});

test('a saved document is kept whole, and the change is listed', async () => {
  const api = client();
  const site = await read(api);
  const next = { ...site, business: { ...site.business, licenceNo: 'TEST-1' } };
  assert.deepEqual((await api.save(next)).ok, true);
  const after = await read(api);
  assert.equal(after.business.licenceNo, 'TEST-1');
  assert.deepEqual(after.hero, site.hero);
  const history = await api.history();
  assert.ok(history.ok);
  assert.equal(auditListSchema.shape.items.parse(history.data)[0]?.entityType, 'site');
});

test('business fields the contract refuses change nothing', async () => {
  const api = client();
  const site = await read(api);
  const bad = { ...site, business: { ...site.business, legalName: 'x'.repeat(201) } };
  assert.deepEqual(await api.save(bad), { ok: false, error: 'refused' });
  assert.equal((await read(api)).business.legalName, site.business.legalName);
});

test('a caller cannot change the stored document through what it was given', async () => {
  const api = client();
  (await read(api)).contact.email = 'changed@example.test';
  assert.notEqual((await read(api)).contact.email, 'changed@example.test');
});

test('a save on an older version is refused, as the API refuses it', async () => {
  const api = client();
  const opened = await read(api);
  assert.ok((await api.save(opened)).ok);

  const stale = await api.save(opened);

  assert.deepEqual(stale, { ok: false, error: 'refused', reason: 'version_conflict' });
});
