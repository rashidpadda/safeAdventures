import { Injectable } from '@nestjs/common';
import { can, type CancelOrderRequest, type CancelOrderResponse } from '@safeadventures/shared';
import { CancelService } from '../../commerce/cancel.service';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { OrderDetailRepository } from './order-detail.repository';

@Injectable()
export class OrderCancelService {
  constructor(
    private readonly cancellations: CancelService,
    private readonly orders: OrderDetailRepository,
    private readonly audit: AuditWriter,
  ) {}

  async cancel(
    orderId: string,
    { reason, refundMinor }: CancelOrderRequest,
    staff: StaffMember,
  ): Promise<CancelOrderResponse> {
    // Cancelling is one permission; giving money back is another.
    if (refundMinor > 0 && !can(staff.staffRole, 'refunds.issue')) {
      throw new DomainError(403, 'FORBIDDEN');
    }
    const before = (await this.orders.order(orderId))?.status;
    return this.cancellations.cancelByStaff(
      orderId,
      { reason, refundMinor, actorId: staff.id },
      (session, outcome) =>
        this.audit.record(
          {
            actorId: staff.id,
            action: 'order.cancel',
            entity: 'order',
            entityId: orderId,
            details: {
              reason,
              refundMinor,
              before: { status: before },
              after: { status: outcome.status },
            },
          },
          session,
        ),
    );
  }
}
