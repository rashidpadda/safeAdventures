import { Injectable } from '@nestjs/common';
import { gulfDate, ordersCsv, type OrderExportQuery } from '@safeadventures/shared';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { toOrderListItem } from './order-list.mapper';
import { OrderListRepository } from './order-list.repository';

/** Above this the file is refused: a silently short one would be read as complete. */
const MAX_ROWS = 10_000;

export interface OrderExport {
  filename: string;
  csv: string;
}

@Injectable()
export class OrderExportService {
  constructor(
    private readonly repository: OrderListRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  async export(query: OrderExportQuery, staff: StaffMember): Promise<OrderExport> {
    const today = gulfDate(new Date());
    const rows = await this.repository.matching(query, today, MAX_ROWS + 1);
    if (rows.length > MAX_ROWS) throw new DomainError(422, 'EXPORT_TOO_LARGE');
    await this.record(query, rows.length, staff);
    const csv = ordersCsv(rows.map((row) => toOrderListItem(row, undefined)));
    return { filename: `bookings-${today}.csv`, csv };
  }

  /** The search text is left out: it is usually a guest's name or number. */
  private record({ q, ...filters }: OrderExportQuery, rows: number, staff: StaffMember) {
    return this.transactions.run((session) =>
      this.audit.record(
        {
          actorId: staff.id,
          action: 'order.export',
          entity: 'order',
          entityId: 'export',
          details: { ...filters, isSearch: Boolean(q), rows },
        },
        session,
      ),
    );
  }
}
