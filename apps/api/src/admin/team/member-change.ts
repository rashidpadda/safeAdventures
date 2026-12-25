/** What a change does to a member. Pure. */
import type { TeamMember, UpdateMemberRequest } from '@safeadventures/shared';

export function memberChange(member: TeamMember, request: UpdateMemberRequest) {
  const next: TeamMember = { ...member, ...request };
  return {
    next,
    before: {
      ...(request.staffRole !== undefined && { staffRole: member.staffRole }),
      ...(request.isActive !== undefined && { isActive: member.isActive }),
    },
    losesOwner: next.staffRole !== 'owner' || !next.isActive,
  };
}
