import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listText } from './locale.ts';

test('listText uses the separator of the language', () => {
  assert.equal(listText(['2 adults', '1 child'], 'en'), '2 adults, 1 child');
  const arabic = listText(['بالغان', 'طفل واحد'], 'ar');
  assert.ok(!arabic.includes(','), arabic);
  assert.ok(arabic.startsWith('بالغان') && arabic.endsWith('طفل واحد'));
  assert.equal(listText(['one'], 'ar'), 'one');
});
