import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ADMIN_MODULES, assertMockDataAllowed, moduleSource } from './registry.ts';

const production = { NODE_ENV: 'production', NEXT_PUBLIC_ADMIN_DATA: 'mock' };

test('a production build refuses mock data', () => {
  assert.throws(() => assertMockDataAllowed(production), /mock/i);
});

test('the e2e opt-in allows a production build with mock data', () => {
  assert.doesNotThrow(() => assertMockDataAllowed({ ...production, ADMIN_ALLOW_MOCK_BUILD: '1' }));
});

test('the live site refuses mock data even with the opt-in', () => {
  assert.throws(
    () =>
      assertMockDataAllowed({
        ...production,
        ADMIN_ALLOW_MOCK_BUILD: '1',
        VERCEL_ENV: 'production',
      }),
    /mock/i,
  );
});

test('development and builds without mock data are never refused', () => {
  assert.doesNotThrow(() => assertMockDataAllowed({ ...production, NODE_ENV: 'development' }));
  assert.doesNotThrow(() => assertMockDataAllowed({ NODE_ENV: 'production' }));
});

test('only development may skip the check: any other environment is treated as a build', () => {
  for (const NODE_ENV of ['test', 'staging', undefined]) {
    assert.throws(() => assertMockDataAllowed({ ...production, NODE_ENV }), /mock/i, NODE_ENV);
  }
});

test('without the flag a module that has no data yet says it is not available', () => {
  assert.equal(moduleSource('customers', false), 'unavailable');
});

test('bookings, dashboard, tours, team, settings, calendar, promos and payments are live', () => {
  assert.equal(moduleSource('bookings', false), 'live');
  assert.equal(moduleSource('dashboard', false), 'live');
  assert.equal(moduleSource('tours', false), 'live');
  assert.equal(moduleSource('team', false), 'live');
  assert.equal(moduleSource('settings', false), 'live');
  assert.equal(moduleSource('calendar', false), 'live');
  assert.equal(moduleSource('promos', false), 'live');
  assert.equal(moduleSource('payments', false), 'live');
});

test('a mock build never reaches the API, live modules included', () => {
  for (const adminModule of ADMIN_MODULES)
    assert.equal(moduleSource(adminModule, true), 'mock', adminModule);
});
