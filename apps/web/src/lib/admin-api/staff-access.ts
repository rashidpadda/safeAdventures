/** Who is using the admin, as `GET /v1/admin/me` answers it. */
import { meSchema, type Me } from '@safeadventures/shared';
import { authFetch } from '../session.ts';

export type StaffAccess =
  | { status: 'allowed'; staff: Me }
  | { status: 'signedOut' }
  | { status: 'noAccess' }
  | { status: 'error' };

export function accessFromProfile(httpStatus: number, body: unknown): StaffAccess {
  if (httpStatus === 401) return { status: 'signedOut' };
  if (httpStatus === 403) return { status: 'noAccess' };
  const staff = meSchema.safeParse(body);
  if (httpStatus !== 200 || !staff.success) return { status: 'error' };
  return { status: 'allowed', staff: staff.data };
}

export async function fetchStaffAccess(): Promise<StaffAccess> {
  try {
    const response = await authFetch('/v1/admin/me');
    const body: unknown = response.ok ? await response.json() : null;
    return accessFromProfile(response.status, body);
  } catch {
    return { status: 'error' };
  }
}
