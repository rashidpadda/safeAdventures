import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import { serviceOptionListSchema } from './services';

const sample = [{ slug: 'desert-safaris', name: { en: 'Desert safaris', ar: '' } }];

test('a service option is its slug and name, nothing more', () => {
  assertContract(serviceOptionListSchema, sample);
  const [service] = sample;
  assert.equal(serviceOptionListSchema.safeParse([{ ...service, order: 1 }]).success, false);
});
