import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  InvitedMember,
  InviteRequest,
  TeamMember,
  UpdateMemberRequest,
} from '@safeadventures/shared';
import { randomBytes } from 'crypto';
import { tokenHash } from '../../common/token-hash';
import { MailService } from '../../notifications/mail.service';
import { isDuplicateKey } from '../platform/api-exception.filter';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import { INVITE_PENDING } from '../platform/invite-pending';
import type { StaffMember } from '../platform/staff.guard';
import { StaffRepository } from '../platform/staff.repository';
import { TransactionRunner } from '../platform/transaction-runner';
import { inviteMail } from './invite-mail';
import { memberChange } from './member-change';
import { toTeamMember } from './team.mapper';
import { TeamRepository } from './team.repository';

const INVITE_VALID_MS = 72 * 60 * 60 * 1000;

@Injectable()
export class TeamService {
  private readonly logger = new Logger(TeamService.name);

  constructor(
    private readonly repository: TeamRepository,
    private readonly accounts: StaffRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  async list(): Promise<TeamMember[]> {
    return (await this.repository.list()).map(toTeamMember);
  }

  /** The member is stored first; the mail follows, so a refused invitation sends nothing. */
  async invite(request: InviteRequest, staff: StaffMember): Promise<InvitedMember> {
    const token = randomBytes(24).toString('hex');
    const member = await this.store(request, token, staff);
    const link = `${this.config.get<string>('WEB_ORIGIN')}/en/reset?token=${token}`;
    return { ...member, isMailSent: await this.send(member, link) };
  }

  /** The member stays whether or not the mail goes: the inviter is told and can act. */
  private async send(member: TeamMember, link: string): Promise<boolean> {
    try {
      return await this.mail.sendBooking(inviteMail(member, link));
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : 'Invitation mail failed');
      return false;
    }
  }

  /**
   * Owners are counted under the team lock, so two changes made at once cannot both pass and leave
   * nobody in charge.
   */
  async update(
    memberId: string,
    request: UpdateMemberRequest,
    staff: StaffMember,
  ): Promise<TeamMember> {
    if (memberId === staff.id) throw new DomainError(409, 'OWN_ACCOUNT');
    await this.accounts.ensureTeamLock();
    return this.transactions.run(async (session) => {
      await this.accounts.lockTeam(session);
      const stored = await this.repository.find(memberId, session);
      if (!stored) throw new DomainError(404, 'NOT_FOUND');
      const member = toTeamMember(stored);
      const { next, before, losesOwner } = memberChange(member, request);
      if (losesOwner && (await this.accounts.isOnlyActiveOwner(memberId, session))) {
        throw new DomainError(409, 'LAST_OWNER');
      }
      await this.repository.update(memberId, request, session);
      await this.audit.record(
        {
          actorId: staff.id,
          action: 'team.update',
          entity: 'user',
          entityId: memberId,
          details: { before, after: request },
        },
        session,
      );
      return next;
    });
  }

  private async store(
    request: InviteRequest,
    token: string,
    staff: StaffMember,
  ): Promise<TeamMember> {
    try {
      return await this.transactions.run(async (session) => {
        if (await this.repository.isEmailTaken(request.email, session)) {
          throw new DomainError(409, 'EMAIL_TAKEN');
        }
        const now = new Date();
        const made = await this.repository.insert(
          {
            ...request,
            passwordHash: INVITE_PENDING,
            invitedAt: now,
            resetTokenHash: tokenHash(token),
            resetTokenExpiresAt: new Date(now.getTime() + INVITE_VALID_MS),
          },
          session,
        );
        await this.audit.record(
          {
            actorId: staff.id,
            action: 'team.invite',
            entity: 'user',
            entityId: String(made._id),
            details: { email: request.email, staffRole: request.staffRole },
          },
          session,
        );
        return toTeamMember(made);
      });
    } catch (error) {
      // The same email arrived twice at once.
      if (isDuplicateKey(error)) throw new DomainError(409, 'EMAIL_TAKEN');
      throw error;
    }
  }
}
