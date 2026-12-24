import assert from 'node:assert/strict';
import { test } from 'node:test';
import { IMAGE_UPLOAD_MAX_BYTES, uploadProblemOf } from './uploads';

test('a JPEG, PNG or WebP up to 3 MB may be sent', () => {
  for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
    assert.equal(uploadProblemOf({ type, size: IMAGE_UPLOAD_MAX_BYTES }), null, type);
  }
});

test('another kind of file, or a larger one, is named', () => {
  assert.equal(uploadProblemOf({ type: 'image/gif', size: 1 }), 'type');
  assert.equal(uploadProblemOf({ type: 'text/plain', size: 1 }), 'type');
  assert.equal(uploadProblemOf({ type: 'image/png', size: IMAGE_UPLOAD_MAX_BYTES + 1 }), 'size');
});
