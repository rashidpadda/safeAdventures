import { Injectable } from '@nestjs/common';
import type { OrderDetail } from '@safeadventures/shared';
import { AuditRepository } from '../platform/audit.repository';
import { DomainError } from '../platform/domain-error';
import { StaffRepository } from '../platform/staff.repository';
import { toOrderDetail } from './order-detail.mapper';
import { OrderDetailRepository } from './order-detail.repository';

/** More entries than one booking collects. */
const HISTORY_LIMIT = 100;

@Injectable()
export class OrderDetailService {
  constructor(
    private readonly repository: OrderDetailRepository,
    private readonly audit: AuditRepository,
    private readonly accounts: StaffRepository,
  ) {}

  async detail(orderId: string): Promise<OrderDetail> {
    const order = await this.repository.order(orderId);
    if (!order) throw new DomainError(404, 'NOT_FOUND');
    const [related, customer, history] = await Promise.all([
      this.repository.related(order),
      // An order the backfill has not reached has no key yet, and so no known history.
      order.customerKey
        ? this.repository.customer(order.customerKey)
        : Promise.resolve({ orders: [], payments: [] }),
      this.historyOf(String(order._id)),
    ]);
    return toOrderDetail({ order, ...related, customer, history });
  }

  private async historyOf(orderId: string) {
    const { rows } = await this.audit.list(
      { entityType: 'order', entityId: orderId },
      { createdAt: -1, _id: -1 },
      { skip: 0, limit: HISTORY_LIMIT },
    );
    const names = await this.accounts.namesOf(rows.map((row) => row.actorId));
    return { rows, names };
  }
}
