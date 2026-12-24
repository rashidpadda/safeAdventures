import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import { inviteRequestSchema, teamListSchema, updateMemberRequestSchema } from './team';

const member = {
  id: '64b000000000000000000001',
  name: 'Test Staff 01',
  email: 'staff01@example.test',
  staffRole: 'finance',
  isActive: true,
  isInvitePending: false,
  invitedAt: '2027-01-02T09:30:00.000Z',
};

test('team members and invitations are strict', () => {
  assertContract(teamListSchema, [member], ['invitedAt']);
  assertContract(inviteRequestSchema, {
    email: 'new01@example.test',
    name: 'Test Staff 02',
    staffRole: 'reservations',
  });
  for (const change of [{ email: 'x' }, { staffRole: 'driver' }, { name: '' }]) {
    const request = { email: 'a@example.test', name: 'N', staffRole: 'admin', ...change };
    assert.equal(inviteRequestSchema.safeParse(request).success, false, JSON.stringify(change));
  }
});

test('a member update changes the role or the access, and nothing else', () => {
  assert.ok(updateMemberRequestSchema.safeParse({ isActive: false }).success);
  for (const change of [{}, { email: 'a@example.test' }]) {
    assert.equal(updateMemberRequestSchema.safeParse(change).success, false);
  }
});
