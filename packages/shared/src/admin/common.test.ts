import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';
import {
  amountMinorSchema,
  apiErrorSchema,
  clearable,
  paxSchema,
  slotSchema,
  isoDateSchema,
  listQuerySchema,
  meSchema,
  objectIdSchema,
  pageSchema,
} from './common';

const ID = '64b000000000000000000001';

test('a list query gets safe defaults and reads numbers from the address bar', () => {
  assert.deepEqual(listQuerySchema.parse({}), { page: 1, pageSize: 25 });
  assert.deepEqual(
    listQuerySchema.parse({ q: ' dune ', page: '2', pageSize: '50', sort: '-bookedAt' }),
    { q: 'dune', page: 2, pageSize: 50, sort: '-bookedAt' },
  );
});

test('a list query refuses oversized pages, page zero and long searches', () => {
  for (const input of [
    { page: 1001 },
    { pageSize: 101 },
    { page: 0 },
    { page: 1.5 },
    { q: 'x'.repeat(101) },
    { pagesize: 5 },
  ]) {
    assert.equal(listQuerySchema.safeParse(input).success, false, JSON.stringify(input));
  }
});

test('a page of results is strict about extra and missing fields', () => {
  const schema = pageSchema(z.object({ name: z.string() }).strict());
  const page = { items: [{ name: 'Test Guest 01' }], total: 1, page: 1, pageSize: 25 };
  assert.deepEqual(schema.parse(page), page);
  assert.equal(schema.safeParse({ ...page, extra: true }).success, false);
  assert.equal(schema.safeParse({ items: [], total: 0, page: 1 }).success, false);
});

test('money is a whole, non-negative number of minor units', () => {
  assert.equal(amountMinorSchema.parse(12900), 12900);
  for (const value of [-1, 1.5, '100', Number.MAX_SAFE_INTEGER + 2]) {
    assert.equal(amountMinorSchema.safeParse(value).success, false, String(value));
  }
});

test('ids are database ids and dates are real calendar days', () => {
  assert.equal(objectIdSchema.parse(ID), ID);
  assert.equal(objectIdSchema.safeParse('guest@example.test').success, false);
  assert.equal(isoDateSchema.parse('2028-02-29'), '2028-02-29');
  for (const value of ['2027-02-29', '2027-13-01', '01-02-2027', '2027-1-1']) {
    assert.equal(isoDateSchema.safeParse(value).success, false, value);
  }
});

test('an error body names its status and code, and may list the fields at fault', () => {
  const refused = { statusCode: 403, code: 'FORBIDDEN', message: 'No access' };
  assert.deepEqual(apiErrorSchema.parse(refused), refused);
  const invalid = {
    statusCode: 400,
    code: 'VALIDATION_FAILED',
    message: ['a', 'b'],
    error: 'Bad Request',
    fields: [{ path: 'contact.email', message: 'Not an email' }],
  };
  assert.deepEqual(apiErrorSchema.parse(invalid), invalid);
});

test('an error body without a code, with a stray key or a malformed field is refused', () => {
  const base = { statusCode: 400, code: 'BAD_REQUEST', message: 'No' };
  for (const input of [
    { statusCode: 400, message: 'No' },
    { ...base, code: '' },
    { ...base, stack: 'x' },
    { ...base, fields: [{ path: 'email' }] },
    { ...base, fields: [{ path: 'email', message: 'No', value: 'a@b.c' }] },
  ]) {
    assert.equal(apiErrorSchema.safeParse(input).success, false, JSON.stringify(input));
  }
});

test('the signed-in staff member has a known role and known permissions', () => {
  const me = {
    id: ID,
    name: 'Test Staff 01',
    email: 'staff01@example.test',
    staffRole: 'finance',
    permissions: ['bookings.read'],
  };
  assert.deepEqual(meSchema.parse(me), me);
  assert.equal(meSchema.safeParse({ ...me, staffRole: 'driver' }).success, false);
  assert.equal(meSchema.safeParse({ ...me, permissions: ['all'] }).success, false);
  assert.equal(meSchema.safeParse({ ...me, passwordHash: 'x' }).success, false);
});

test('a departure slot is a 24-hour time', () => {
  for (const slot of ['00:00', '08:30', '23:59']) assert.equal(slotSchema.parse(slot), slot);
  for (const slot of ['24:00', '8:30', '12:60', '2 pm']) {
    assert.equal(slotSchema.safeParse(slot).success, false, slot);
  }
});

test('guest numbers are whole and not negative', () => {
  assert.ok(paxSchema.safeParse({ adult: 2, child: 0, infant: 0 }).success);
  assert.equal(paxSchema.safeParse({ adult: -1, child: 0, infant: 0 }).success, false);
  assert.equal(paxSchema.safeParse({ adult: 1.5, child: 0, infant: 0 }).success, false);
});

test('in a change, an omitted field stays, null clears it and a value sets it', () => {
  const change = z.object({ until: clearable(z.string().min(1)) }).strict();
  assert.deepEqual(change.parse({}), {});
  assert.deepEqual(change.parse({ until: null }), { until: null });
  assert.deepEqual(change.parse({ until: 'x' }), { until: 'x' });
  assert.equal(change.safeParse({ until: '' }).success, false);
});
