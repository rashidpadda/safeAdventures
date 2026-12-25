import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { InviteRequest, TeamMember } from '@safeadventures/shared';
import { randomBytes } from 'crypto';
import { tokenHash } from '../../common/token-hash';
import { MailService } from '../../notifications/mail.service';
import { isDuplicateKey } from '../platform/api-exception.filter';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import { INVITE_PENDING } from '../platform/invite-pending';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { inviteMail } from './invite-mail';
import { toTeamMember } from './team.mapper';
import { TeamRepository } from './team.repository';

const INVITE_VALID_MS = 72 * 60 * 60 * 1000;

@Injectable()
export class TeamService {
  constructor(
    private readonly repository: TeamRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  async list(): Promise<TeamMember[]> {
    return (await this.repository.list()).map(toTeamMember);
  }

  /** The member is stored first; the mail follows, so a refused invitation sends nothing. */
  async invite(request: InviteRequest, staff: StaffMember): Promise<TeamMember> {
    const token = randomBytes(24).toString('hex');
    const member = await this.store(request, token, staff);
    const link = `${this.config.get<string>('WEB_ORIGIN')}/en/reset?token=${token}`;
    await this.mail.sendBooking(inviteMail(member, link));
    return member;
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
