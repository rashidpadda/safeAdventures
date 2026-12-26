/** The team client over the API: `/v1/admin/team`. */
import {
  invitedMemberSchema,
  TEAM_REFUSALS,
  teamListSchema,
  teamMemberSchema,
} from '@safeadventures/shared';
import { httpRequest } from '../http-request.ts';
import type { TeamClient } from './client.ts';

const TEAM = '/v1/admin/team';

export const createHttpTeamClient = (): TeamClient => ({
  list: () => httpRequest(TEAM, teamListSchema),
  invite: (body) =>
    httpRequest(`${TEAM}/invite`, invitedMemberSchema, {
      method: 'POST',
      body,
      reasons: TEAM_REFUSALS,
    }),
  update: (memberId, body) =>
    httpRequest(`${TEAM}/${encodeURIComponent(memberId)}`, teamMemberSchema, {
      method: 'PATCH',
      body,
      reasons: TEAM_REFUSALS,
    }),
});
