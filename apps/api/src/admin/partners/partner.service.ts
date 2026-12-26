import { Injectable } from '@nestjs/common';
import type {
  PartnerApplication,
  PartnerDecision,
  PartnerDecisionRequest,
  PartnerStatus,
} from '@safeadventures/shared';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { StaffRepository } from '../platform/staff.repository';
import { TransactionRunner } from '../platform/transaction-runner';
import { toApplication } from './partner.mapper';
import { PartnerRepository, type StoredApplication } from './partner.repository';

const STATUS_OF: Record<PartnerDecision, PartnerStatus> = {
  approve: 'approved',
  reject: 'rejected',
  ask: 'info_requested',
};

/** Decisions are recorded only: no login, rates or message to the applicant (OQ11). */
@Injectable()
export class PartnerService {
  constructor(
    private readonly repository: PartnerRepository,
    private readonly accounts: StaffRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  async list(): Promise<PartnerApplication[]> {
    return this.present(await this.repository.list());
  }

  async decide(
    applicationId: string,
    decision: PartnerDecision,
    { note }: PartnerDecisionRequest,
    staff: StaffMember,
  ): Promise<PartnerApplication> {
    const stored = await this.transactions.run(async (session) => {
      const current = await this.repository.find(applicationId, session);
      if (!current) throw new DomainError(404, 'NOT_FOUND');
      const status = STATUS_OF[decision];
      const change = { status, decidedBy: staff.id, ...(note && { note }) };
      const saved = await this.repository.decide(applicationId, change, session);
      // The same final decision again is answered as before, so a repeat changes nothing.
      if (!saved && current.status === status) return current;
      if (!saved) throw new DomainError(409, 'ALREADY_DECIDED');
      await this.audit.record(
        {
          actorId: staff.id,
          action: `partner.${decision}`,
          entity: 'partner',
          entityId: applicationId,
          details: { before: current.status, after: status, note },
        },
        session,
      );
      return saved;
    });
    const [presented] = await this.present([stored]);
    return presented!;
  }

  private async present(rows: StoredApplication[]): Promise<PartnerApplication[]> {
    const names = await this.accounts.namesOf(rows.flatMap((row) => row.decidedBy ?? []));
    return rows.map((row) => toApplication(row, names));
  }
}
