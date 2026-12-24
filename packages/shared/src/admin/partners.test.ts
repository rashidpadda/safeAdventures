import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import {
  partnerApplicationListSchema,
  partnerDecisionRequestSchema,
  partnerApplicationSchema,
} from './partners';

const application = {
  id: '64b000000000000000000001',
  companyName: 'Test Company 01',
  licenceNo: 'TEST-0001',
  email: 'partner01@example.test',
  phone: '+000000000000',
  message: 'Sample application',
  status: 'approved',
  appliedAt: '2027-01-02T09:30:00.000Z',
  decidedAt: '2027-01-03T09:30:00.000Z',
  decidedByName: 'Test Staff 01',
  note: 'Checked the licence',
};
const DECISION = ['decidedAt', 'decidedByName', 'note'];

test('partner applications are strict', () => {
  assertContract(partnerApplicationSchema, application, DECISION);
  assertContract(partnerApplicationListSchema, [application], DECISION);
  assert.equal(
    partnerApplicationSchema.safeParse({ ...application, status: 'vip' }).success,
    false,
  );
});

test('a decision may carry a short note', () => {
  assertContract(partnerDecisionRequestSchema, { note: 'Welcome' }, ['note']);
  assert.equal(partnerDecisionRequestSchema.safeParse({ note: 'x'.repeat(501) }).success, false);
});
