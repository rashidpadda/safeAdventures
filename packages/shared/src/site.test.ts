import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSafeMessage, mergeSiteSettings, messagePlaceholders } from './site';

test('old stored settings gain the new home content and text fields', () => {
  const merged = mergeSiteSettings({ contact: undefined } as never);
  assert.deepEqual(merged.home.stats, []);
  assert.deepEqual(merged.home.videos, { hero: '', trailer: '', cta: '' });
  assert.deepEqual(merged.text, {});
});

test('stored video choice keeps the other video defaults', () => {
  const merged = mergeSiteSettings({ home: { videos: { hero: 'buggies' } } } as never);
  assert.equal(merged.home.videos.hero, 'buggies');
  assert.equal(merged.home.videos.cta, '');
});

test('placeholders are found once each, in order', () => {
  assert.deepEqual(messagePlaceholders('{count} of {total}, {count}'), ['count', 'total']);
  assert.deepEqual(messagePlaceholders('Thrill level {level, number}'), ['level']);
});

test('edited wording must keep placeholders and balanced braces', () => {
  assert.equal(isSafeMessage('{count} adventures', '{count} trips'), true);
  assert.equal(isSafeMessage('{count} adventures', 'Many trips'), false);
  assert.equal(isSafeMessage('Hello', 'Hello {name}'), false);
  assert.equal(isSafeMessage('{count} adventures', '{count} trips}'), false);
  assert.equal(isSafeMessage('Book now', 'Reserve today'), true);
});
