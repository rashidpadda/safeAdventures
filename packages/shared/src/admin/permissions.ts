/** What a staff member can be. Customers have no staff role. */
export const STAFF_ROLES = ['owner', 'admin', 'reservations', 'finance'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const PERMISSIONS = [
  'bookings.read',
  'bookings.write',
  'refunds.issue',
  'catalog.write',
  'pricing.write',
  'partners.manage',
  'reports.read',
  'content.write',
  'team.manage',
  'settings.write',
  'customers.export',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/**
 * Who may do what, from the AdminTeam board. The API enforces it; the web only hides controls.
 * The board has no row for catalogue or content editing, so both stay with owner and admin.
 */
const ROLES_ALLOWED: Record<Permission, readonly StaffRole[]> = {
  'bookings.read': ['owner', 'admin', 'reservations', 'finance'],
  'bookings.write': ['owner', 'admin', 'reservations'],
  'refunds.issue': ['owner', 'admin', 'finance'],
  'catalog.write': ['owner', 'admin'],
  'pricing.write': ['owner', 'admin'],
  'partners.manage': ['owner', 'admin', 'finance'],
  'reports.read': ['owner', 'admin', 'finance'],
  'content.write': ['owner', 'admin'],
  'team.manage': ['owner'],
  'settings.write': ['owner'],
  // Not on the board: PHASE2_PLAN OQ13 (personal data leaves the system).
  'customers.export': ['owner', 'admin'],
};

export function can(role: StaffRole, permission: Permission): boolean {
  return ROLES_ALLOWED[permission].includes(role);
}

export function permissionsFor(role: StaffRole): Permission[] {
  return PERMISSIONS.filter((permission) => can(role, permission));
}
