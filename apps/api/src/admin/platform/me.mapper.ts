import { permissionsFor, type Me } from '@safeadventures/shared';
import type { StaffMember } from './staff.guard';

export function toMe({ id, name, email, staffRole }: StaffMember): Me {
  return { id, name, email, staffRole, permissions: permissionsFor(staffRole) };
}
