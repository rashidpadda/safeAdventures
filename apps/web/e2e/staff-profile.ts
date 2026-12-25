import { permissionsFor, STAFF_ROLES, type Me, type StaffRole } from '@safeadventures/shared';

/** What `GET /v1/admin/me` answers for the test staff member. */
export function staffProfile(staffRole: string = 'owner'): Me {
  const role: StaffRole = STAFF_ROLES.find((known) => known === staffRole) ?? 'owner';
  return {
    id: '64b000000000000000000001',
    name: 'Test Staff 01',
    email: 'staff01@example.test',
    staffRole: role,
    permissions: permissionsFor(role),
  };
}
