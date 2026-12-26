import assert from 'node:assert/strict';
import { test } from 'node:test';
import { websiteOnly } from './website-only.ts';

test('an earlier form sends the website settings, never the business ones or their version', () => {
  const read = { hero: 'h', business: { licenceNo: 'TEST-1' }, updatedAt: '2027-01-01' };

  assert.deepEqual(websiteOnly(read), { hero: 'h' });
  assert.equal(read.business.licenceNo, 'TEST-1');
});
