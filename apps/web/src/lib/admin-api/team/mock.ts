/** The team screen's data client on sample staff. Nothing is sent anywhere. */
import {
  inviteRequestSchema,
  updateMemberRequestSchema,
  type TeamMember,
  type TeamRefusal,
} from '@safeadventures/shared';
import { failed, refused, succeeded } from '../client-result.ts';
import { createMockServer, type MockOptions } from '../mock-server.ts';
import type { TeamClient } from './client.ts';
import { createTeamFixtures, SAMPLE_SELF_ID } from './fixtures.ts';

export function createMockTeamClient({
  selfId = SAMPLE_SELF_ID,
  ...options
}: MockOptions & { selfId?: string } = {}): TeamClient {
  const team = createTeamFixtures();
  const server = createMockServer(team, options);
  const now = options.now ?? (() => new Date());
  let lastId = 90000;

  const activeOwners = () =>
    team.filter((member) => member.staffRole === 'owner' && member.isActive);

  return {
    list: () => server.answer(() => succeeded(structuredClone([...server.visible()]))),
    invite: (input) =>
      server.answer(() => {
        const request = inviteRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        if (team.some((member) => member.email === request.data.email)) {
          return refused('email_taken');
        }
        const id = (lastId += 1).toString(16).padStart(24, '0');
        const added: TeamMember = {
          ...request.data,
          id,
          isActive: true,
          isInvitePending: true,
          invitedAt: now().toISOString(),
        };
        team.push(added);
        // Sample data sends nothing, so there is no failure to report.
        return succeeded({ ...structuredClone(added), isMailSent: true });
      }),
    update: (memberId, input) =>
      server.answer(() => {
        const request = updateMemberRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        return server.onRow<TeamMember, TeamRefusal>(memberId, (member) => {
          if (member.id === selfId) return { refused: 'own_account' as const };
          const next = { ...member, ...request.data };
          const losesOwner =
            activeOwners().length === 1 &&
            activeOwners()[0]?.id === memberId &&
            (next.staffRole !== 'owner' || !next.isActive);
          if (losesOwner) return { refused: 'last_owner' as const };
          return { row: next, data: structuredClone(next) };
        });
      }),
  };
}
