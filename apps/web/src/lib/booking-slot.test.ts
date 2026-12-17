import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addToCartError, resolveSlot, slotProblem } from './booking-slot.ts';

test('a single offered slot is selected automatically', () => {
  assert.equal(resolveSlot(['14:30'], ''), '14:30');
});

test('several slots and nothing chosen selects nothing', () => {
  assert.equal(resolveSlot(['09:00', '16:00'], ''), '');
});

test('a still-offered selection is kept', () => {
  assert.equal(resolveSlot(['09:00', '16:00'], '16:00'), '16:00');
  assert.equal(resolveSlot(['14:30'], '14:30'), '14:30');
});

test('a selection that is no longer offered is replaced only when exactly one slot remains', () => {
  assert.equal(resolveSlot(['15:00'], '09:00'), '15:00');
  assert.equal(resolveSlot(['09:00', '16:00'], '15:00'), '');
  assert.equal(resolveSlot([], '09:00'), '');
});

test('slotProblem: pick a time with several, none with zero, ok with a valid choice', () => {
  assert.equal(slotProblem(['09:00', '16:00'], ''), 'pick');
  assert.equal(slotProblem([], ''), 'none');
  assert.equal(slotProblem(['09:00', '16:00'], '09:00'), null);
  assert.equal(slotProblem(['09:00'], '16:00'), 'pick');
});

test('sold out only when the availability reason says so', () => {
  assert.equal(addToCartError({ availability: { reason: 'SOLD_OUT' } }), 'SOLD_OUT');
  assert.equal(addToCartError({ availability: { reason: 'CUTOFF' } }), 'CUTOFF');
});

test('a validation 400 never becomes sold out', () => {
  assert.equal(addToCartError({ message: ['slot must match /^\\d{2}:\\d{2}$/'] }), 'GENERIC');
  assert.equal(addToCartError({ statusCode: 400 }), 'GENERIC');
  assert.equal(addToCartError(undefined), 'GENERIC');
  assert.equal(addToCartError(null), 'GENERIC');
  assert.equal(addToCartError({ errors: ['SOMETHING_ELSE'] }), 'GENERIC');
});

test('a known quote error shows its own message', () => {
  assert.equal(addToCartError({ errors: ['MIN_PAX'] }), 'MIN_PAX');
  assert.equal(addToCartError({ errors: ['x', 'NO_ADULT'] }), 'NO_ADULT');
  assert.equal(
    addToCartError({ errors: ['MIN_PAX'], availability: { reason: 'SOLD_OUT' } }),
    'SOLD_OUT',
  );
});
