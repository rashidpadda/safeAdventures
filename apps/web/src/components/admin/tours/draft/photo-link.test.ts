import assert from 'node:assert/strict';
import { test } from 'node:test';
import { imageKeySchema } from '@safeadventures/shared';
import { keyOfLink, linkOfKey } from './photo-link.ts';

test('a link or an uploaded photo is kept as typed', () => {
  for (const typed of ['https://example.test/a.jpg', `/v1/assets/${'a'.repeat(24)}`, '']) {
    assert.equal(keyOfLink(typed), typed);
    assert.equal(linkOfKey(typed), typed);
  }
});

test('a library name typed as a link is refused, and stays in the box', () => {
  const key = keyOfLink('camel');
  assert.equal(imageKeySchema.safeParse(key).success, false);
  assert.equal(linkOfKey(key), 'camel');
});

test('a library photo leaves the link box empty', () => {
  assert.equal(linkOfKey('camel'), '');
});
