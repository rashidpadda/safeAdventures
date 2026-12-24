import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ADMIN_MODULES, assertMockDataAllowed, bookingsPath, moduleSource } from './registry.ts';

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

test('without the flag a module shows its old screen, or says it is not available', () => {
  assert.equal(moduleSource('bookings', false), 'legacy');
  assert.equal(moduleSource('tours', false), 'legacy');
  assert.equal(moduleSource('settings', false), 'legacy');
  assert.equal(moduleSource('calendar', false), 'unavailable');
});

test('with the flag every module that is not live uses mock data', () => {
  for (const adminModule of ADMIN_MODULES)
    assert.equal(moduleSource(adminModule, true), 'mock', adminModule);
});

test('a normal build keeps the old bookings address; only a new screen takes the new one', () => {
  assert.equal(bookingsPath('legacy'), '/admin/bookings-classic');
  assert.equal(bookingsPath('mock'), '/admin/bookings');
  assert.equal(bookingsPath('live'), '/admin/bookings');
  assert.equal(bookingsPath(), '/admin/bookings-classic');
});
