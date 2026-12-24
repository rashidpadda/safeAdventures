/** Made-up staff. The first is the owner the sample data treats as signed in. */
import type { TeamMember } from '@safeadventures/shared';

export const SAMPLE_SELF_ID = '64b000000000000000000001';

const member = (
  number: number,
  staffRole: TeamMember['staffRole'],
  extra: Partial<TeamMember> = {},
): TeamMember => ({
  id: `64b00000000000000000000${number}`,
  name: `Test Staff 0${number}`,
  email: `staff0${number}@example.test`,
  staffRole,
  isActive: true,
  isInvitePending: false,
  ...extra,
});

export const createTeamFixtures = (): TeamMember[] => [
  member(1, 'owner'),
  member(2, 'admin'),
  member(3, 'reservations'),
  member(4, 'finance', { invitedAt: '2026-12-01T08:00:00.000Z', isInvitePending: true }),
  member(5, 'reservations', { isActive: false }),
];
