import assert from 'node:assert/strict';
import { test } from 'node:test';
import { customerDetailSchema, customerListSchema } from '@safeadventures/shared';
import { createMockCustomersClient } from './mock.ts';

const client = () => createMockCustomersClient({ delayMs: 0, scenario: () => 'normal' });

async function list(query = {}) {
  const result = await client().list({ pageSize: 100, ...query });
  assert.ok(result.ok);
  return customerListSchema.parse(result.data);
}

test('a person with several orders appears once, under an id that hides the address', async () => {
  const { items } = await list();
  assert.equal(new Set(items.map((person) => person.email)).size, items.length);
  const returning = items.find((person) => person.bookings > 1);
  assert.ok(returning);
  assert.ok(!returning.id.includes('guest'));
});

test('segments keep those with a trip ahead, or more than one booking', async () => {
  const upcoming = (await list({ segment: 'upcoming' })).items;
  assert.ok(upcoming.length > 0 && upcoming.every((person) => person.nextTrip !== null));
  const returning = (await list({ segment: 'returning' })).items;
  assert.ok(returning.length > 0 && returning.every((person) => person.bookings > 1));
});

test('search matches name, email and phone, and pages the answer', async () => {
  const [first] = (await list()).items;
  assert.ok(first);
  for (const q of [first.name, first.email.toUpperCase(), first.phone]) {
    assert.ok(
      (await list({ q })).items.some((person) => person.id === first.id),
      q,
    );
  }
  const page = await client().list({ page: 2, pageSize: 10 });
  assert.ok(page.ok);
  assert.equal(page.data.items.length, 10);
});

test('a customer is opened with their orders', async () => {
  const returning = (await list({ segment: 'returning' })).items[0];
  assert.ok(returning);
  const result = await client().get(returning.id);
  assert.ok(result.ok);
  const detail = customerDetailSchema.parse(result.data);
  assert.ok(detail.orders.length >= returning.bookings);
  assert.deepEqual(await client().get('f'.repeat(64)), { ok: false, error: 'notFound' });
});

test('the export holds every matching person, safely quoted', async () => {
  const result = await client().exportCsv({});
  assert.ok(result.ok);
  assert.equal(result.data.trim().split('\r\n').length - 1, (await list()).total);
  assert.match(result.data, /"'=Test Formula Guest"/);
});

test('the next trip comes first, or the highest spend', async () => {
  const byTrip = (await list()).items.map((person) => person.nextTrip);
  const ahead = byTrip.filter((date) => date !== null);
  assert.deepEqual(byTrip, [...[...ahead].sort(), ...byTrip.slice(ahead.length).map(() => null)]);
  const spends = (await list({ sort: '-spend' })).items.map((person) => person.spendMinor);
  assert.deepEqual(
    spends,
    [...spends].sort((a, b) => b - a),
  );
});

test('the export keeps phone numbers plain and names the first channel', async () => {
  const result = await client().exportCsv({});
  assert.ok(result.ok);
  assert.match(result.data, /"First channel"/);
  assert.match(result.data, /"\+\d/);
  assert.doesNotMatch(result.data, /"'\+\d/);
});
