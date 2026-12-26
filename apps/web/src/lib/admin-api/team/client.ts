/** The team screen talks to this and never knows whether the data is sample or real. */
import type {
  InvitedMember,
  inviteRequestSchema,
  TeamMember,
  TeamRefusal,
  updateMemberRequestSchema,
} from '@safeadventures/shared';
import type { z } from 'zod';
import type { ClientResult } from '../client-result.ts';

export type InviteInput = z.input<typeof inviteRequestSchema>;
export type UpdateMemberInput = z.input<typeof updateMemberRequestSchema>;

export interface TeamClient {
  list(): Promise<ClientResult<TeamMember[]>>;
  /** The new member sets a password from an emailed link. */
  invite(request: InviteInput): Promise<ClientResult<InvitedMember, TeamRefusal>>;
  update(
    memberId: string,
    request: UpdateMemberInput,
  ): Promise<ClientResult<TeamMember, TeamRefusal>>;
}
