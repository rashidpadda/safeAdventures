import assert from 'node:assert/strict';
import { test } from 'node:test';
import { auditListQuerySchema, auditListSchema } from './audit';
import { assertContract } from './contract-checks.test';

const ID = '64b000000000000000000001';
const list = {
  items: [
    {
      id: ID,
      createdAt: '2027-01-02T09:30:00.000Z',
      actorId: ID,
      actorName: 'Test Staff 01',
      action: 'product.update',
      entityType: 'product',
      entityId: ID,
      details: { fields: ['title'] },
    },
  ],
  total: 1,
  page: 1,
  pageSize: 25,
};

test('the audit list is strict apart from the free-form details', () => {
  // `details` holds whatever the action recorded, so its inner fields are not fixed.
  const fixed = { ...list, items: list.items.map(({ details, ...entry }) => entry) };
  assertContract(auditListSchema, fixed, []);
  assert.ok(auditListSchema.safeParse(list).success);
});

test('the list filters by entity and person', () => {
  assert.ok(auditListQuerySchema.safeParse({ entity: 'order', actorId: ID, page: 2 }).success);
  assert.equal(auditListQuerySchema.safeParse({ entity: 'planet' }).success, false);
});
