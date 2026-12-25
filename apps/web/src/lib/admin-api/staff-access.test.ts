import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PERMISSIONS } from '@safeadventures/shared';
import { accessFromProfile } from './staff-access.ts';

const profile = {
  id: '64b000000000000000000001',
  name: 'Test Staff 01',
  email: 'staff01@example.test',
  role: 'admin',
  wishlist: [],
};

test('an admin is an owner with every permission', () => {
  assert.deepEqual(accessFromProfile(200, profile), {
    status: 'allowed',
    staff: {
      id: profile.id,
      name: profile.name,
      email: profile.email,
      staffRole: 'owner',
      permissions: [...PERMISSIONS],
    },
  });
});

test('a signed-in customer has no access', () => {
  assert.deepEqual(accessFromProfile(200, { ...profile, role: 'customer' }), {
    status: 'noAccess',
  });
});

test('401 means signed out', () => {
  assert.deepEqual(accessFromProfile(401, null), { status: 'signedOut' });
});

test('a server error or an unreadable answer is not treated as signed out', () => {
  assert.deepEqual(accessFromProfile(500, null), { status: 'error' });
  assert.deepEqual(accessFromProfile(200, { role: 'admin' }), { status: 'error' });
});

test('a staff role in the profile is honoured; without one an admin stays an owner', () => {
  const result = accessFromProfile(200, { ...profile, staffRole: 'reservations' });
  assert.equal(result.status, 'allowed');
  if (result.status !== 'allowed') return;
  assert.equal(result.staff.staffRole, 'reservations');
  assert.deepEqual(result.staff.permissions, ['bookings.read', 'bookings.write']);
  assert.deepEqual(accessFromProfile(200, { ...profile, staffRole: 'driver' }), {
    status: 'error',
  });
});
