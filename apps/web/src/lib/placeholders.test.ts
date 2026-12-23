import assert from 'node:assert/strict';
import { test } from 'node:test';
import { businessValue, hasToken, withoutTokenSentences } from './placeholders.ts';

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
