import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCalendarClient } from './load-client.ts';

test('only a mocked module in a flagged build has a client here, and it is kept', async () => {
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
  assert.equal(loadCalendarClient('mock'), null);
  process.env.NEXT_PUBLIC_ADMIN_DATA = 'mock';
  for (const source of ['legacy', 'unavailable'] as const) {
    assert.equal(loadCalendarClient(source), null, source);
  }
  const first = loadCalendarClient('mock');
  assert.ok(await first);
  assert.equal(loadCalendarClient('mock'), first);
});

test('a live module gets the API client, whatever the flag', async () => {
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
  assert.ok(await loadCalendarClient('live'));
});
