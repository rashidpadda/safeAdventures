import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultBusinessSettings } from '@safeadventures/shared';
import {
  businessValue,
  hasToken,
  licenceDetailsOf,
  shownStats,
  withoutTokenSentences,
} from './placeholders.ts';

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
  assert.equal(businessValue(''), null);
  assert.equal(businessValue('  '), null);
  assert.equal(businessValue('[TRN]'), null);
  assert.equal(businessValue(' 100123 '), '100123');
});

test('the licence details shown are those saved in the admin, in the page language', () => {
  const business = {
    ...defaultBusinessSettings(),
    dtcmNo: 'TEST-DTCM',
    registeredAddress: { en: 'Test Street', ar: 'شارع الاختبار' },
  };

  assert.deepEqual(licenceDetailsOf(business, 'en'), {
    dtcm: 'TEST-DTCM',
    trn: null,
    address: 'Test Street',
  });
  assert.equal(licenceDetailsOf(business, 'ar').address, 'شارع الاختبار');
});

test('the support figure shows the saved hours, and figures still unknown stay hidden', () => {
  const stats = [
    { key: 'years', value: '[YEARS]' },
    { key: 'support', value: '[SUPPORT HOURS]' },
  ] as const;

  assert.deepEqual(shownStats(stats, 'Every day, 8am to 10pm'), [
    { key: 'support', value: 'Every day, 8am to 10pm' },
  ]);
  assert.deepEqual(shownStats(stats, null), []);
});
