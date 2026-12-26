import { Injectable } from '@nestjs/common';
import type { CreatePromoRequest, Promo, UpdatePromoRequest } from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { isDuplicateKey } from '../platform/api-exception.filter';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { newRecordOf, toPromo, versionOf, writeOf } from './promo.mapper';
import { PromoRepository } from './promo.repository';

function assertForwardDates({ validFrom, validTo }: Promo): void {
  if (validFrom && validTo && validFrom > validTo) {
    const message = '"validFrom" is after "validTo"';
    throw new DomainError(400, 'VALIDATION_FAILED', [{ path: 'validTo', message }]);
  }
}

@Injectable()
export class PromoService {
  constructor(
    private readonly repository: PromoRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  async list(): Promise<Promo[]> {
    return (await this.repository.list()).map(toPromo);
  }

  /** The unique index decides who gets a code, however many ask at once. */
  async create(request: CreatePromoRequest, staff: StaffMember): Promise<Promo> {
    try {
      return await this.transactions.run(async (session) => {
        const made = toPromo(await this.repository.insert(newRecordOf(request), session));
        await this.record(staff, 'promo.create', { after: made }, made.id, session);
        return made;
      });
    } catch (error) {
      if (isDuplicateKey(error)) throw new DomainError(409, 'CODE_TAKEN');
      throw error;
    }
  }

  update(promoId: string, request: UpdatePromoRequest, staff: StaffMember): Promise<Promo> {
    return this.transactions.run(async (session) => {
      const stored = await this.repository.find(promoId, session);
      if (!stored) throw new DomainError(404, 'NOT_FOUND');
      if (versionOf(stored) !== new Date(request.updatedAt).toISOString()) {
        throw new DomainError(409, 'VERSION_CONFLICT');
      }
      const saved = await this.repository.update(stored._id, writeOf(request), session);
      if (!saved) throw new DomainError(409, 'LIMIT_BELOW_USED');
      const after = toPromo(saved);
      assertForwardDates(after);
      await this.record(
        staff,
        'promo.update',
        { before: toPromo(stored), after },
        promoId,
        session,
      );
      return after;
    });
  }

  private record(
    staff: StaffMember,
    action: string,
    details: Record<string, unknown>,
    entityId: string,
    session: ClientSession,
  ) {
    return this.audit.record(
      { actorId: staff.id, action, entity: 'promo', entityId, details },
      session,
    );
  }
}
