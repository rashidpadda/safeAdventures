/** Who is using the admin. Until `GET /v1/admin/me` exists (task P2) this reads `GET /v1/me`. */
import { permissionsFor, STAFF_ROLES, type Me } from '@safeadventures/shared';
import { z } from 'zod';
import { authFetch } from '../session.ts';

export type StaffAccess =
  | { status: 'allowed'; staff: Me }
  | { status: 'signedOut' }
  | { status: 'noAccess' }
  | { status: 'error' };

const profileSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.string(),
  /** Sent from task P2 on. */
  staffRole: z.enum(STAFF_ROLES).optional(),
});

export function accessFromProfile(httpStatus: number, body: unknown): StaffAccess {
  if (httpStatus === 401) return { status: 'signedOut' };
  const profile = profileSchema.safeParse(body);
  if (httpStatus !== 200 || !profile.success) return { status: 'error' };
  const { id, name, email, role } = profile.data;
  if (role !== 'admin') return { status: 'noAccess' };
  // Existing admins become owners when staff roles arrive (PHASE2_PLAN, OQ1).
  const staffRole = profile.data.staffRole ?? 'owner';
  return {
    status: 'allowed',
    staff: { id, name, email, staffRole, permissions: permissionsFor(staffRole) },
  };
}

export async function fetchStaffAccess(): Promise<StaffAccess> {
  try {
    const response = await authFetch('/v1/me');
    const body: unknown = response.ok ? await response.json() : null;
    return accessFromProfile(response.status, body);
  } catch {
    return { status: 'error' };
  }
}
