import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  IMAGE_UPLOAD_MAX_BYTES,
  uploadProblemOf,
  uploadRequestSchema,
  uploadResponseSchema,
} from './uploads';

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

test('an upload is a name and a data URL, answered with where to find it', () => {
  assert.ok(
    uploadRequestSchema.safeParse({ name: 'a', dataUrl: 'data:image/png;base64,AA==' }).success,
  );
  assert.equal(uploadRequestSchema.safeParse({ name: 'a' }).success, false);
  assert.equal(
    uploadRequestSchema.safeParse({ name: 'a', dataUrl: 'data:,', x: 1 }).success,
    false,
  );
  assert.ok(uploadResponseSchema.safeParse({ id: '1'.repeat(24), url: '/v1/assets/1' }).success);
});

test('a long file name is cut to 120 characters, not refused', () => {
  const result = uploadRequestSchema.safeParse({ name: 'a'.repeat(300), dataUrl: 'data:,' });
  assert.equal(result.success && result.data.name.length, 120);
});
