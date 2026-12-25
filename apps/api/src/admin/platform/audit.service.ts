import { Injectable, Logger } from '@nestjs/common';
import type { AuditEntry, AuditListQuery, Page } from '@safeadventures/shared';
import { toAuditEntry } from './audit.mapper';
import { AuditRepository, type StoredAuditLog } from './audit.repository';
import { pageOf, pageWindow, sortBy } from './pagination';
import { StaffRepository } from './staff.repository';

const SORTABLE = { createdAt: 'createdAt' };

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    private readonly logs: AuditRepository,
    private readonly accounts: StaffRepository,
  ) {}

  async list(query: AuditListQuery): Promise<Page<AuditEntry>> {
    const { entity, actorId, q, sort } = query;
    const { rows, total } = await this.logs.list(
      { entityType: entity, actorId, q },
      sortBy(sort, SORTABLE, '-createdAt'),
      pageWindow(query),
    );
    const names = await this.accounts.namesOf(rows.map((row) => row.actorId));
    const items = rows.flatMap((row) => this.entryOf(row, names));
    return pageOf(items, total, query);
  }

  /** `total` still counts a row left out here: it is in the log, only not readable. */
  private entryOf(row: StoredAuditLog, names: Map<string, string>): AuditEntry[] {
    const entry = toAuditEntry(row, names);
    if (entry) return [entry];
    this.logger.warn(`Audit row ${String(row._id)} does not fit the contract: left out`);
    return [];
  }
}
