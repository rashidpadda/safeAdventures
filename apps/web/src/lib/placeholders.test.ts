import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  businessValue,
  hasToken,
  isPlaceholder,
  placeholder,
  withoutTokenSentences,
} from './placeholders.ts';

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

test('hasToken finds a token anywhere in a string, and nothing else', () => {
  assert.equal(hasToken('[RATING] ★'), true);
  assert.equal(hasToken('guests since [YEAR]'), true);
  assert.equal(hasToken('TRN [TRN].'), true);
  assert.equal(hasToken('4.9 ★ from [1] review'), false);
});

test('withoutTokenSentences keeps only the sentences with real content', () => {
  assert.equal(
    withoutTokenSentences('[COMMISSION] on every booking. A link for your desk.'),
    'A link for your desk.',
  );
  assert.equal(withoutTokenSentences('نرد خلال [REPLY TIME].'), '');
  assert.equal(withoutTokenSentences('No fees. No minimum.'), 'No fees. No minimum.');
});

test('businessValue gives a real value only', () => {
  assert.equal(businessValue('trn'), null);
  assert.equal(businessValue('trn', '  '), null);
  assert.equal(businessValue('trn', '[TRN]'), null);
  assert.equal(businessValue('trn', ' 100123 '), '100123');
});
