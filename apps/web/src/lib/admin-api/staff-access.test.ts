import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PERMISSIONS, permissionsFor } from '@safeadventures/shared';
import { accessFromProfile } from './staff-access.ts';

const me = {
  id: '64b000000000000000000001',
  name: 'Test Staff 01',
  email: 'staff01@example.test',
  staffRole: 'reservations',
  permissions: permissionsFor('reservations'),
};

test('a staff member has the role and permissions the API names', () => {
  assert.deepEqual(accessFromProfile(200, me), { status: 'allowed', staff: me });
  const owner = { ...me, staffRole: 'owner', permissions: [...PERMISSIONS] };
  assert.deepEqual(accessFromProfile(200, owner), { status: 'allowed', staff: owner });
});

test('401 means signed out, and 403 means not staff', () => {
  assert.deepEqual(accessFromProfile(401, null), { status: 'signedOut' });
  assert.deepEqual(accessFromProfile(403, null), { status: 'noAccess' });
});

test('a server error or an unreadable answer is not treated as signed out', () => {
  assert.deepEqual(accessFromProfile(500, null), { status: 'error' });
  assert.deepEqual(accessFromProfile(200, { role: 'admin' }), { status: 'error' });
  assert.deepEqual(accessFromProfile(200, { ...me, staffRole: 'driver' }), { status: 'error' });
  assert.deepEqual(accessFromProfile(200, { ...me, permissions: undefined }), { status: 'error' });
});
