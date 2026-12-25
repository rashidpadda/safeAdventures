import type { TeamMember } from '@safeadventures/shared';
import { INVITE_PENDING } from '../platform/invite-pending';
import type { StoredMember } from './team.repository';

export function toTeamMember(stored: StoredMember): TeamMember {
  return {
    id: String(stored._id),
    name: stored.name,
    email: stored.email,
    // Admins stored without a role are owners, and without the flag active (OQ1).
    staffRole: stored.staffRole ?? 'owner',
    isActive: stored.isActive !== false,
    isInvitePending: stored.passwordHash === INVITE_PENDING,
    ...(stored.invitedAt && { invitedAt: stored.invitedAt.toISOString() }),
  };
}
