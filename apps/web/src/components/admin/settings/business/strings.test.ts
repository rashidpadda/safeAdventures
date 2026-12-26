import assert from 'node:assert/strict';
import { test } from 'node:test';
import { settingsStrings as words } from './strings.ts';

const claims = () =>
  JSON.stringify([words.description, words.hints, words.missing(['Legal name'])]);

test('the settings screen promises no voucher or tax invoice: none prints these values', () => {
  assert.doesNotMatch(claims(), /voucher|invoice/i);
});

test('each business value says where it is really shown', () => {
  assert.match(words.hints.legalName, /not shown/i);
  assert.match(words.hints.licenceNo, /not shown/i);
  assert.match(words.hints.dtcmNo, /footer and on the safety page/i);
  assert.match(words.hints.hoursEn, /safety page/i);
  assert.match(words.hints.hoursAr, /safety page/i);
  for (const field of ['taxRegistrationNo', 'addressEn', 'addressAr'] as const) {
    assert.match(words.hints[field], /footer/i, field);
  }
});
