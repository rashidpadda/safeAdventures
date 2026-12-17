import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isPlaceholder, placeholder } from './placeholders.ts';

test('returns the bracket token when no value is set', () => {
  assert.equal(placeholder('dtcm'), '[DTCM NO.]');
  assert.equal(placeholder('trn', ''), '[TRN]');
  assert.equal(placeholder('address', '   '), '[OFFICE ADDRESS]');
  assert.equal(placeholder('licence', null), '[LICENCE NO.]');
});

test('returns the real value once the owner supplies it', () => {
  assert.equal(placeholder('trn', ' 1234 '), '1234');
});

test('isPlaceholder recognises tokens only', () => {
  assert.equal(isPlaceholder('[TRN]'), true);
  assert.equal(isPlaceholder('TRN 1234'), false);
});
