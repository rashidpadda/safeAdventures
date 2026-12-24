import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTourFixtures } from '../../../../lib/admin-api/tours/fixtures.ts';
import {
  emptyPackageForm,
  formOf,
  newPackageOf,
  packageChangeOf,
  priceBoxesOf,
} from './package-form.ts';

const [tour] = createTourFixtures();
const [shared, private_] = tour?.variants ?? [];
assert.ok(shared && private_);

test('an untouched form is no change', () => {
  assert.equal(packageChangeOf(shared, formOf(shared)), null);
});

test('only what changed is sent, with prices in fils', () => {
  const form = formOf(shared);
  const changed = { ...form, capacity: '35', prices: { ...form.prices, adult: '130.50' } };
  assert.deepEqual(packageChangeOf(shared, changed), {
    request: { capacity: 35, prices: [{ paxType: 'adult', amountMinor: 13050 }] },
    errors: {},
  });
});

test('both guest limits are sent together, so they can be judged together', () => {
  const change = packageChangeOf(shared, { ...formOf(shared), minPax: '9' });
  assert.ok(change?.errors.maxPax);
});

test('bad numbers, times and prices are named by their box', () => {
  const form = formOf(shared);
  const change = packageChangeOf(shared, {
    ...form,
    name: ' ',
    capacity: '',
    slots: '14:30, 25:00',
    prices: { adult: '1.005' },
  });
  assert.deepEqual(Object.keys(change?.errors ?? {}).sort(), [
    'capacity',
    'name',
    'prices',
    'slots',
  ]);
});

test('a package keeps an adult or a per-vehicle price', () => {
  const change = packageChangeOf(shared, { ...formOf(shared), prices: { adult: '' } });
  assert.ok(change?.errors.prices);
});

test('a shared package prices guests; a private one prices the vehicle', () => {
  assert.deepEqual(priceBoxesOf(shared, formOf(shared)), ['adult', 'child', 'infant']);
  assert.deepEqual(priceBoxesOf(private_, formOf(private_)), ['vehicle']);
});

test('a new package starts empty, and every missing box is named', () => {
  const { errors } = newPackageOf(emptyPackageForm());
  assert.deepEqual(Object.keys(errors).sort(), ['capacity', 'name', 'prices', 'slots']);
});

test('a filled new package is what the contract takes, with prices in fils', () => {
  const form = {
    ...emptyPackageForm(),
    name: 'Test Sunset',
    slots: '08:00, 14:30',
    capacity: '20',
    prices: { adult: '99.50' },
  };
  const { request, errors } = newPackageOf(form);
  assert.deepEqual(errors, {});
  assert.deepEqual(request?.slots, ['08:00', '14:30']);
  assert.deepEqual(request?.prices, [{ paxType: 'adult', amountMinor: 9950 }]);
  assert.equal(request?.name.ar, '');
});
