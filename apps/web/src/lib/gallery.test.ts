import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrowDelta, galleryLayout, stepIndex } from './gallery.ts';

test('layout follows the photo count', () => {
  assert.equal(galleryLayout(0), 'single');
  assert.equal(galleryLayout(1), 'single');
  assert.equal(galleryLayout(2), 'pair');
  assert.equal(galleryLayout(3), 'full');
  assert.equal(galleryLayout(9), 'full');
});

test('stepIndex wraps in both directions and survives an empty list', () => {
  assert.equal(stepIndex(0, 1, 3), 1);
  assert.equal(stepIndex(2, 1, 3), 0);
  assert.equal(stepIndex(0, -1, 3), 2);
  assert.equal(stepIndex(1, -4, 3), 0);
  assert.equal(stepIndex(0, 1, 0), 0);
});

test('arrow keys are mirrored in RTL and other keys do nothing', () => {
  assert.equal(arrowDelta('ArrowRight', false), 1);
  assert.equal(arrowDelta('ArrowLeft', false), -1);
  assert.equal(arrowDelta('ArrowRight', true), -1);
  assert.equal(arrowDelta('ArrowLeft', true), 1);
  assert.equal(arrowDelta('Enter', false), 0);
  assert.equal(arrowDelta('Home', true), 0);
});
