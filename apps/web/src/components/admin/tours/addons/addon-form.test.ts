import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Addon } from '@safeadventures/shared';
import { addonChangeOf, addonFormOf, emptyAddonForm, newAddonOf } from './addon-form.ts';

const addon: Addon = {
  id: 'a'.repeat(24),
  slug: 'quad-bike',
  name: { en: 'Quad bike', ar: 'دراجة' },
  priceMinor: 15000,
  perPax: false,
  maxQty: 4,
  isActive: true,
};

test('a new extra needs a name, a price and a quantity', () => {
  const { request, errors } = newAddonOf(emptyAddonForm());
  assert.equal(request, null);
  assert.deepEqual(Object.keys(errors).sort(), ['name', 'price']);
});

test('a new extra is sent in fils', () => {
  const form = { ...emptyAddonForm(), name: ' Camel ride ', price: '45.50', maxQty: '2' };
  assert.deepEqual(newAddonOf(form).request, {
    name: { en: 'Camel ride', ar: '' },
    priceMinor: 4550,
    perPax: true,
    maxQty: 2,
  });
});

test('quantities outside 1 to 50 are refused', () => {
  for (const maxQty of ['0', '51', '1.5', '']) {
    const form = { ...addonFormOf(addon), maxQty };
    assert.ok(addonChangeOf(addon, form)?.errors.maxQty, maxQty);
  }
});

test('an untouched extra sends nothing', () => {
  assert.equal(addonChangeOf(addon, addonFormOf(addon)), null);
});

test('only the changed boxes are sent, and the Arabic name is kept', () => {
  const form = { ...addonFormOf(addon), name: 'Quad ride' };
  assert.deepEqual(addonChangeOf(addon, form)?.request, {
    name: { en: 'Quad ride', ar: 'دراجة' },
  });
});

test('the Arabic name is sent with its English', () => {
  const form = { ...addonFormOf(addon), nameAr: 'دراجة رباعية' };
  assert.deepEqual(addonChangeOf(addon, form)?.request, {
    name: { en: 'Quad bike', ar: 'دراجة رباعية' },
  });
});
