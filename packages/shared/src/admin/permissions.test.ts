import assert from 'node:assert/strict';
import { test } from 'node:test';
import { can, PERMISSIONS, permissionsFor, STAFF_ROLES, type Permission } from './permissions';

/** The matrix on the AdminTeam board, written out per role so a change to it is deliberate. */
const expected: Record<(typeof STAFF_ROLES)[number], Permission[]> = {
  owner: [...PERMISSIONS],
  admin: [
    'bookings.read',
    'bookings.write',
    'refunds.issue',
    'catalog.write',
    'pricing.write',
    'partners.manage',
    'reports.read',
    'content.write',
    'customers.export',
  ],
  reservations: ['bookings.read', 'bookings.write'],
  finance: ['bookings.read', 'refunds.issue', 'partners.manage', 'reports.read'],
};

for (const role of STAFF_ROLES) {
  test(`${role} is allowed exactly the permissions on the matrix`, () => {
    for (const permission of PERMISSIONS) {
      assert.equal(can(role, permission), expected[role].includes(permission), permission);
    }
    assert.deepEqual(permissionsFor(role), expected[role]);
  });
}

test('only the owner manages the team and the settings', () => {
  for (const permission of ['team.manage', 'settings.write'] as const) {
    assert.deepEqual(
      STAFF_ROLES.filter((role) => can(role, permission)),
      ['owner'],
    );
  }
});

test('only the owner and admin export customer data', () => {
  assert.deepEqual(
    STAFF_ROLES.filter((role) => can(role, 'customers.export')),
    ['owner', 'admin'],
  );
});

test('changing the returned list does not change what a role may do', () => {
  permissionsFor('reservations').push('team.manage');
  assert.equal(can('reservations', 'team.manage'), false);
});
