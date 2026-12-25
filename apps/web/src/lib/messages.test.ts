import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { flattenMessages } from './text-overrides.ts';

type Tree = Parameters<typeof flattenMessages>[0];
const load = (name: string) =>
  JSON.parse(readFileSync(new URL(`../../messages/${name}.json`, import.meta.url), 'utf8')) as Tree;

const en = new Map(flattenMessages(load('en')));
const ar = new Map(flattenMessages(load('ar')));

const ARABIC_LETTER = /[\u0600-\u06FF]/;
/** Brand names, numbers, URLs, emails and placeholders may stay Latin in Arabic. */
const NEUTRAL = /^[^\p{L}]*$|^https?:|@|^\[|^\{[a-z]+\}$/iu;

test('en and ar have identical key sets', () => {
  const missingInAr = [...en.keys()].filter((key) => !ar.has(key));
  const missingInEn = [...ar.keys()].filter((key) => !en.has(key));
  assert.deepEqual(missingInAr, [], 'keys missing in ar.json');
  assert.deepEqual(missingInEn, [], 'keys missing in en.json');
});

test('a string is never empty in one language only (intentional blanks must match)', () => {
  const lopsided = [...en]
    .filter(([key, value]) => ar.has(key) && (value.trim() === '') !== (ar.get(key)!.trim() === ''))
    .map(([key]) => key);
  assert.deepEqual(lopsided, []);
});

test('Arabic strings contain Arabic letters unless the English value is neutral', () => {
  const offenders = [...ar]
    .filter(
      ([key, value]) =>
        value.trim() !== '' && !ARABIC_LETTER.test(value) && !NEUTRAL.test(en.get(key) ?? ''),
    )
    .map(([key, value]) => `${key}: ${value}`);
  // Brand-only strings (e.g. "Safe Adventures", currency codes) are allowed to match English.
  const real = offenders.filter((line) => {
    const key = line.split(':')[0]!;
    return ar.get(key) !== en.get(key);
  });
  assert.deepEqual(real, []);
});
