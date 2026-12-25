import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTourFixtures } from '../../../../lib/admin-api/tours/fixtures.ts';
import {
  emptyPackageForm,
  formOf,
  newPackageOf,
  packageChangeOf,
  priceBoxesOf,
  mergedForm,
  previewFromPrice,
  withEdit,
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
    request: {
      updatedAt: shared.updatedAt,
      capacity: 35,
      // Prices merge by guest type, so only the changed one goes.
      prices: [{ paxType: 'adult', amountMinor: 13050 }],
    },
    errors: {},
  });
});

test('one guest limit goes alone, and is judged against the other', () => {
  const change = packageChangeOf(shared, { ...formOf(shared), minPax: '9' });
  assert.ok(change?.errors.maxPax);
  assert.deepEqual(packageChangeOf(shared, { ...formOf(shared), minPax: '2' })?.request, {
    updatedAt: shared.updatedAt,
    minPax: 2,
  });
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
    prices: { adult: '99.50', child: '50', infant: '0' },
  };
  const { request, errors } = newPackageOf(form);
  assert.deepEqual(errors, {});
  assert.deepEqual(request?.slots, ['08:00', '14:30']);
  assert.deepEqual(
    request?.prices.map((price) => price.amountMinor),
    [9950, 5000, 0],
  );
  assert.equal(request?.name.ar, '');
});

test('a guest type that is allowed needs its price', () => {
  const noChildPrice = { ...shared, prices: [{ paxType: 'adult' as const, amountMinor: 12900 }] };
  const ticked = { ...noChildPrice, allowChild: false, allowInfant: false };
  const change = packageChangeOf(ticked, { ...formOf(ticked), allowChild: true });
  assert.ok(change?.errors.prices);
  const turnedShared = packageChangeOf(private_, { ...formOf(private_), kind: 'shared' });
  assert.ok(turnedShared?.errors.prices);
});

test('a box that is not on screen is never sent or judged', () => {
  const form = formOf(shared);
  const hidden = { ...form, allowChild: false, prices: { ...form.prices, child: 'abc' } };
  assert.deepEqual(packageChangeOf(shared, hidden), {
    request: { allowChild: false, updatedAt: shared.updatedAt },
    errors: {},
  });
  assert.equal(packageChangeOf(shared, form, false), null);
});

test('only the fields the person changed are kept, so a later read is not undone', () => {
  const edit = withEdit(shared, {}, { capacity: '35' });
  assert.deepEqual(edit, { capacity: '35' });
  const elsewhere = {
    ...shared,
    prices: [{ paxType: 'adult' as const, amountMinor: 20000 }, ...shared.prices.slice(1)],
  };
  assert.deepEqual(packageChangeOf(elsewhere, mergedForm(elsewhere, edit))?.request, {
    updatedAt: elsewhere.updatedAt,
    capacity: 35,
  });
  assert.deepEqual(withEdit(shared, edit, { capacity: String(shared.capacity) }), {});
  const priced = withEdit(shared, {}, { prices: { adult: '150' } });
  assert.deepEqual(priced, { prices: { adult: '150' } });
});

test('a time listed twice is refused', () => {
  assert.ok(packageChangeOf(shared, { ...formOf(shared), slots: '08:00, 08:00' })?.errors.slots);
});

test('without an adult or vehicle price there is no from price to show', () => {
  const form = formOf(shared);
  const emptied = { ...form, prices: { ...form.prices, adult: '' } };
  assert.equal(previewFromPrice([{ variant: shared, form: emptied }]), null);
  assert.equal(previewFromPrice([{ variant: shared, form }]), 12900);
});

test('the new package dialog sends no hidden box', () => {
  const form = {
    ...emptyPackageForm(),
    name: 'Test Car',
    slots: '08:00',
    capacity: '2',
    prices: { adult: '10', child: '5', vehicle: '500' },
  };
  const car = newPackageOf({ ...form, kind: 'private' as const });
  assert.deepEqual(car.request?.prices, [{ paxType: 'vehicle', amountMinor: 50000 }]);
  const adultsOnly = newPackageOf({ ...form, allowChild: false, allowInfant: false });
  assert.deepEqual(adultsOnly.request?.prices, [{ paxType: 'adult', amountMinor: 1000 }]);
});

test('a package can be taken off sale with prices missing, and needs them to return', () => {
  const unpriced = { ...shared, prices: shared.prices.slice(0, 1) };
  assert.deepEqual(packageChangeOf(unpriced, { ...formOf(unpriced), isActive: false }), {
    request: { isActive: false, updatedAt: unpriced.updatedAt },
    errors: {},
  });
  const off = { ...unpriced, isActive: false };
  assert.ok(packageChangeOf(off, { ...formOf(off), isActive: true })?.errors.prices);
});

test('a price cannot be removed by emptying its box', () => {
  const off = { ...shared, isActive: false };
  const form = formOf(off);
  const emptied = { ...form, prices: { ...form.prices, child: '' } };
  assert.ok(packageChangeOf(off, emptied)?.errors.prices);
});

test('the Arabic name is sent with the English of the latest read', () => {
  const latest = { ...shared, name: { en: 'Renamed', ar: '' } };
  const form = mergedForm(latest, { nameAr: 'قياسي' });
  assert.deepEqual(packageChangeOf(latest, form)?.request, {
    updatedAt: latest.updatedAt,
    name: { en: 'Renamed', ar: 'قياسي' },
  });
});

test('a new package may have an Arabic name, but not only that', () => {
  const form = { ...emptyPackageForm(), name: '', nameAr: 'قياسي' };
  assert.ok(newPackageOf(form).errors.name);
});
