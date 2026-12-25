import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MESSAGE_MAX,
  buildTradeMessage,
  validateTrade,
  type TradeValues,
} from './trade-message.ts';

const valid: TradeValues = {
  businessType: 'hotel',
  company: 'Palm Hotel',
  cityCountry: 'Dubai, UAE',
  licence: 'TL-12345',
  dtcmIata: '',
  contactName: 'Sophie Martin',
  email: 'desk@palm.example',
  phone: '+971501234567',
  guestsBand: '20to100',
  notes: '',
  agreed: true,
};

test('a complete application has no errors', () => {
  assert.deepEqual(validateTrade(valid), []);
});

test('the licence number stays required and needs 3 characters like the API', () => {
  assert.deepEqual(validateTrade({ ...valid, licence: '  ' }), [
    { field: 'licence', code: 'required' },
  ]);
  assert.deepEqual(validateTrade({ ...valid, licence: 'ab' }), [
    { field: 'licence', code: 'short' },
  ]);
});

test('errors come in page order and cover the other required fields', () => {
  const errors = validateTrade({
    ...valid,
    businessType: '',
    company: '',
    email: 'nope',
    phone: '123',
    agreed: false,
  });
  assert.deepEqual(
    errors.map((e) => `${e.field}:${e.code}`),
    ['businessType:required', 'company:required', 'email:email', 'phone:short', 'agreed:required'],
  );
});

test('the message folds the extra fields as labelled lines', () => {
  assert.equal(
    buildTradeMessage({ ...valid, dtcmIata: 'IATA 99', notes: 'We have 200 rooms.' }),
    [
      'We have 200 rooms.',
      '',
      'Business type: Hotel',
      'City and country: Dubai, UAE',
      'DTCM or IATA number: IATA 99',
      'Contact name: Sophie Martin',
      'Monthly guests: 20 to 100',
    ].join('\n'),
  );
});

test('without notes the body is just the lines, and optional empty fields leave no line', () => {
  const body = buildTradeMessage(valid);
  assert.ok(body.startsWith('Business type: Hotel'));
  assert.ok(!body.includes('DTCM or IATA'));
  assert.ok(body.length >= 10, 'long enough for the API (10 characters)');
  const bare = buildTradeMessage({ ...valid, guestsBand: '', cityCountry: '', contactName: '' });
  assert.equal(bare, 'Business type: Hotel');
});

test('long notes are cut so the labelled lines stay whole', () => {
  const body = buildTradeMessage({ ...valid, notes: 'x'.repeat(5000) });
  assert.ok(body.length <= MESSAGE_MAX);
  assert.ok(body.endsWith('Monthly guests: 20 to 100'));
});

test('extra spaces in a line are collapsed', () => {
  assert.ok(
    buildTradeMessage({ ...valid, cityCountry: '  Abu   Dhabi ' }).includes(
      'City and country: Abu Dhabi',
    ),
  );
});
