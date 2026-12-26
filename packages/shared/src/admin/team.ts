/** `/v1/admin/team`. Everything here needs `team.manage`. */
import { z } from 'zod';
import { objectIdSchema, timestampSchema } from './common';
import { STAFF_ROLES } from './permissions';

/** Why the API refuses an invitation or a change; the screen explains each. */
export const TEAM_REFUSALS = ['email_taken', 'own_account', 'last_owner'] as const;
export type TeamRefusal = (typeof TEAM_REFUSALS)[number];

export const teamMemberSchema = z
  .object({
    id: objectIdSchema,
    name: z.string(),
    email: z.string().email(),
    staffRole: z.enum(STAFF_ROLES),
    isActive: z.boolean(),
    /** Invited, and the password not yet set. */
    isInvitePending: z.boolean(),
    /** Absent for accounts that existed before invitations. */
    invitedAt: timestampSchema.optional(),
  })
  .strict();
export type TeamMember = z.infer<typeof teamMemberSchema>;
/** `POST …/invite` answers with the new member and whether the mail to them went out. */
export const invitedMemberSchema = teamMemberSchema.extend({ isMailSent: z.boolean() });
export type InvitedMember = z.infer<typeof invitedMemberSchema>;
/** `GET` */
export const teamListSchema = z.array(teamMemberSchema);

/** `POST …/invite`; the new member sets a password from an emailed link. */
export const inviteRequestSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(120),
    name: z.string().trim().min(1).max(80),
    staffRole: z.enum(STAFF_ROLES),
  })
  .strict();
export type InviteRequest = z.infer<typeof inviteRequestSchema>;

/**
 * `PATCH …/:id`; answers with the member. The API refuses a change of one's own role and any
 * change that would leave no active owner.
 */
export const updateMemberRequestSchema = z
  .object({ staffRole: z.enum(STAFF_ROLES).optional(), isActive: z.boolean().optional() })
  .strict()
  .refine((change) => Object.keys(change).length > 0, 'Nothing to change');
export type UpdateMemberRequest = z.infer<typeof updateMemberRequestSchema>;
