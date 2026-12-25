import { Injectable } from '@nestjs/common';
import type { AuditEntity } from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { AuditRepository } from './audit.repository';

export interface AuditedChange {
  actorId: string;
  /** Such as "product.update". */
  action: string;
  entity: AuditEntity;
  entityId: string;
  /** Before and after for money, price, role and settings. No tokens, passwords or card data. */
  details?: Record<string, unknown>;
}

/**
 * Records a change in the transaction that makes it (ADR 6): no change without its entry, and no
 * entry for a change that was refused.
 */
@Injectable()
export class AuditWriter {
  constructor(private readonly repository: AuditRepository) {}

  record({ entity, details, ...change }: AuditedChange, session: ClientSession): Promise<void> {
    return this.repository.insert({ ...change, entityType: entity, meta: details }, session);
  }
}
