import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leadFromName, toE164, validateCheckout, type CheckoutValues } from './checkout-schema.ts';

const valid: CheckoutValues = {
  name: 'Sophie Martin',
  email: 'sophie@example.com',
  dial: '44',
  national: '7700 900418',
  leadFirst: '',
  leadLast: '',
  pickup: '',
  requests: '',
  terms: true,
  others: [],
};
const fields = (v: CheckoutValues) => validateCheckout(v).errors.map((e) => `${e.field}:${e.code}`);

test('a complete form passes and builds the API payload', () => {
  const r = validateCheckout(valid);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.payload, {
    contact: { name: 'Sophie Martin', email: 'sophie@example.com', phone: '+447700900418' },
    lead: { firstName: 'Sophie', lastName: 'Martin' },
    otherTravellers: [],
  });
});

test('the phone is E.164: plus, dial code, digits, no trunk zero', () => {
  assert.equal(toE164('971', '050 123 4567'), '+971501234567');
  assert.equal(toE164('+44', '07700-900418'), '+447700900418');
  assert.equal(toE164('971', ''), '');
  assert.equal(toE164('', '501234567'), '');
});

test('the lead traveller defaults from the contact name and can be overridden', () => {
  assert.deepEqual(leadFromName('  Mary Ann  van Dyke '), { first: 'Mary', last: 'Ann van Dyke' });
  assert.deepEqual(leadFromName(''), { first: '', last: '' });
  const r = validateCheckout({ ...valid, leadFirst: 'Thomas', leadLast: 'Lee' });
  assert.deepEqual(r.payload?.lead, { firstName: 'Thomas', lastName: 'Lee' });
});

test('a one-word name needs a lead last name', () => {
  assert.deepEqual(fields({ ...valid, name: 'Sophie' }), ['leadLast:required']);
  assert.deepEqual(fields({ ...valid, name: 'Sophie', leadLast: 'Martin' }), []);
});

test('errors come in page order so focus goes to the first one', () => {
  assert.deepEqual(fields({ ...valid, name: '', email: 'x', national: '', terms: false }), [
    'name:required',
    'email:email',
    'phone:required',
    'leadFirst:required',
    'leadLast:required',
    'terms:terms',
  ]);
});

test('email, phone length and field limits', () => {
  assert.deepEqual(fields({ ...valid, email: 'a@b' }), ['email:email']);
  assert.deepEqual(fields({ ...valid, national: '123' }), ['phone:phone']);
  assert.deepEqual(fields({ ...valid, national: '1'.repeat(20) }), ['phone:phone']);
  assert.deepEqual(fields({ ...valid, pickup: 'x'.repeat(201) }), ['pickup:tooLong']);
  assert.deepEqual(fields({ ...valid, requests: 'x'.repeat(501) }), ['requests:tooLong']);
  assert.deepEqual(fields({ ...valid, leadFirst: 'x'.repeat(81) }), ['leadFirst:tooLong']);
});

test('the terms box is required', () => {
  assert.deepEqual(fields({ ...valid, terms: false }), ['terms:terms']);
});

test('other travellers need both names; blank rows are dropped; optional text is omitted when empty', () => {
  const r = validateCheckout({
    ...valid,
    pickup: ' JW Marriott ',
    others: [
      { first: 'Thomas', last: 'Martin' },
      { first: 'Léa', last: '' },
      { first: '', last: '' },
    ],
  });
  assert.deepEqual(r.payload?.otherTravellers, [{ firstName: 'Thomas', lastName: 'Martin' }]);
  assert.equal(r.payload?.pickup, 'JW Marriott');
  assert.equal('requests' in (r.payload ?? {}), false);
});

test('the payload is null while there are errors', () => {
  assert.equal(validateCheckout({ ...valid, name: '' }).payload, null);
});
