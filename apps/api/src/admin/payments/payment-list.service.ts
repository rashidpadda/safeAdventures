import { Injectable } from '@nestjs/common';
import {
  gulfDate,
  paymentsCsv,
  type PaymentExportQuery,
  type PaymentList,
  type PaymentListQuery,
  type PaymentRow,
} from '@safeadventures/shared';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import { pageOf, pageWindow } from '../platform/pagination';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { moneyFilters } from './payment-list.query';
import { PaymentListRepository, type MoneyRow } from './payment-list.repository';
import { toPaymentRows } from './payment-row.mapper';

/** Above this the file is refused: a silently short one would be read as complete. */
const MAX_ROWS = 10_000;

@Injectable()
export class PaymentListService {
  constructor(
    private readonly repository: PaymentListRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  async list(query: PaymentListQuery): Promise<PaymentList> {
    const filters = await this.filtersOf(query);
    const { rows, total, totals } = await this.repository.page(filters, pageWindow(query));
    return { ...pageOf(await this.rowsOf(rows), total, query), totals };
  }

  async export(query: PaymentExportQuery, staff: StaffMember) {
    const filters = await this.filtersOf(query);
    const found = await this.repository.matching(filters, MAX_ROWS + 1);
    if (found.length > MAX_ROWS) throw new DomainError(422, 'EXPORT_TOO_LARGE');
    await this.record(query, found.length, staff);
    const csv = paymentsCsv(await this.rowsOf(found));
    return { filename: `payments-${gulfDate(new Date())}.csv`, csv };
  }

  private async filtersOf(query: PaymentExportQuery) {
    const orderIds = query.q ? await this.repository.orderIdsMatching(query.q) : undefined;
    return moneyFilters(query, orderIds);
  }

  private async rowsOf(rows: MoneyRow[]): Promise<PaymentRow[]> {
    const orderIds = [...new Set(rows.map((row) => row.orderId))];
    const [orders, payments, pending] = await Promise.all([
      this.repository.ordersOf(orderIds),
      this.repository.paymentsOf(orderIds),
      this.repository.pendingRefunds(orderIds),
    ]);
    return toPaymentRows(rows, { orders, payments, pending });
  }

  /** The search text is left out: it is usually a guest's name. */
  private record({ q, ...filters }: PaymentExportQuery, rows: number, staff: StaffMember) {
    return this.transactions.run((session) =>
      this.audit.record(
        {
          actorId: staff.id,
          action: 'payment.export',
          entity: 'order',
          entityId: 'export',
          details: { ...filters, isSearch: Boolean(q), rows },
        },
        session,
      ),
    );
  }
}
