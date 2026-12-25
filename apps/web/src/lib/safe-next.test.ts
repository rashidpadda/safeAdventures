import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeNext } from './safe-next.ts';

test('same-site paths pass, with query and hash', () => {
  assert.equal(safeNext('/account'), '/account');
  assert.equal(safeNext('/cart?x=1#top'), '/cart?x=1#top');
  assert.equal(safeNext('/'), '/');
});

test('a language prefix is dropped because the router adds it', () => {
  assert.equal(safeNext('/en/account'), '/account');
  assert.equal(safeNext('/ar'), '/');
  assert.equal(safeNext('/english'), '/english');
});

test('anything that leaves the site is refused', () => {
  for (const bad of [
    '//evil.example',
    '///evil.example',
    '/\\evil.example',
    '\\evil.example',
    'https://evil.example',
    'http://evil.example/a',
    'javascript:alert(1)',
    'evil.example',
    '',
    '/en//evil.example',
    '/a b',
    '/a\nb',
  ]) {
    assert.equal(safeNext(bad), null, bad);
  }
});

test('missing or non-string values give null', () => {
  assert.equal(safeNext(null), null);
  assert.equal(safeNext(undefined), null);
});

test('very long values are refused', () => {
  assert.equal(safeNext('/' + 'a'.repeat(400)), null);
});
