import { Injectable } from '@nestjs/common';
import {
  customersCsv,
  customerSummaryFrom,
  gulfDate,
  type CustomerDetail,
  type CustomerExportQuery,
  type CustomerListQuery,
  type CustomerSummary,
} from '@safeadventures/shared';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import { pageOf, pageWindow } from '../platform/pagination';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { toCustomer, toCustomerDetail } from './customer.mapper';
import { CustomerRepository } from './customer.repository';

/** Above this the file is refused: a silently short one would be read as complete. */
const MAX_ROWS = 10_000;
const WINDOW_MS = 90 * 24 * 60 * 60_000;
const KEY = /^[a-f\d]{64}$/;

@Injectable()
export class CustomerService {
  constructor(
    private readonly repository: CustomerRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  async list(query: CustomerListQuery) {
    const today = gulfDate(new Date());
    const [{ rows, total }, summary] = await Promise.all([
      this.repository.page(query, today, pageWindow(query)),
      this.summary(today),
    ]);
    return { ...pageOf(rows.map(toCustomer), total, query), summary };
  }

  async detail(key: string): Promise<CustomerDetail> {
    const person = KEY.test(key) ? await this.repository.person(key, gulfDate(new Date())) : null;
    if (!person) throw new DomainError(404, 'NOT_FOUND');
    return toCustomerDetail(person, await this.repository.ordersOf(key));
  }

  async export(query: CustomerExportQuery, staff: StaffMember) {
    const today = gulfDate(new Date());
    const rows = await this.repository.matching(query, today, MAX_ROWS + 1);
    if (rows.length > MAX_ROWS) throw new DomainError(422, 'EXPORT_TOO_LARGE');
    await this.record(query, rows.length, staff);
    return { filename: `customers-${today}.csv`, csv: customersCsv(rows.map(toCustomer)) };
  }

  private async summary(today: string): Promise<CustomerSummary> {
    const monthStart = new Date(`${today.slice(0, 7)}-01T00:00:00+04:00`);
    const [counts, collected] = await Promise.all([
      this.repository.counts(today, monthStart),
      this.repository.collectedSince(new Date(Date.now() - WINDOW_MS)),
    ]);
    return customerSummaryFrom({ ...counts, ...collected });
  }

  /** The search text is left out: it is usually a guest's name, number or address. */
  private record({ q, ...filters }: CustomerExportQuery, rows: number, staff: StaffMember) {
    return this.transactions.run((session) =>
      this.audit.record(
        {
          actorId: staff.id,
          action: 'customer.export',
          entity: 'user',
          entityId: 'export',
          details: { ...filters, isSearch: Boolean(q), rows },
        },
        session,
      ),
    );
  }
}
