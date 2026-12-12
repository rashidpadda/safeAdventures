import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyTextOverrides, flattenMessages } from './text-overrides.ts';

const messages = {
  landing: { faq: { title: 'GOOD TO KNOW' }, adventures: { count: '{count} adventures' } },
};

test('admin wording replaces built-in text for its language only', () => {
  const en = applyTextOverrides(messages, { 'landing.faq.title': { en: 'FAQ', ar: '' } }, 'en');
  const ar = applyTextOverrides(messages, { 'landing.faq.title': { en: 'FAQ', ar: '' } }, 'ar');
  assert.equal((en.landing as never as { faq: { title: string } }).faq.title, 'FAQ');
  assert.equal((ar.landing as never as { faq: { title: string } }).faq.title, 'GOOD TO KNOW');
  assert.equal(messages.landing.faq.title, 'GOOD TO KNOW', 'defaults are not mutated');
});

test('wording that breaks placeholders or targets unknown keys is ignored', () => {
  const out = applyTextOverrides(
    messages,
    {
      'landing.adventures.count': { en: 'Lots of trips', ar: '' },
      'landing.nothing.here': { en: 'x', ar: '' },
      landing: { en: 'x', ar: '' },
    },
    'en',
  );
  assert.deepEqual(out, messages);
});

test('messages flatten to dotted paths', () => {
  assert.deepEqual(flattenMessages(messages), [
    ['landing.faq.title', 'GOOD TO KNOW'],
    ['landing.adventures.count', '{count} adventures'],
  ]);
});
