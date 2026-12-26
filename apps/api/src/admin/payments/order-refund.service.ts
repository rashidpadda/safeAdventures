import { Injectable } from '@nestjs/common';
import { PAYMENT_STATUSES, type RefundRequest, type RefundResponse } from '@safeadventures/shared';
import { OrderStateRepository } from '../../commerce/order-state.repository';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { storedValue } from '../platform/stored-value';
import { RefundService } from '../refunds/refund.service';
import { OrderRefundRepository } from './order-refund.repository';

/** Part of a booking's money given back by staff. The booking itself stays as it is. */
@Injectable()
export class OrderRefundService {
  constructor(
    private readonly repository: OrderRefundRepository,
    private readonly refunds: RefundService,
    private readonly state: OrderStateRepository,
  ) {}

  async refund(orderId: string, request: RefundRequest, staff: StaffMember) {
    if ((await this.repository.refundedMinor(orderId)) === null) {
      throw new DomainError(404, 'NOT_FOUND');
    }
    // One money operation at a time: a cancel and a refund never run together.
    if (!(await this.state.claimMoney(orderId))) throw new DomainError(409, 'CANCEL_IN_PROGRESS');
    try {
      return await this.send(orderId, request, staff);
    } finally {
      await this.state.releaseCancel(orderId);
    }
  }

  private async send(
    orderId: string,
    { amountMinor, reason, idempotencyKey }: RefundRequest,
    staff: StaffMember,
  ): Promise<RefundResponse> {
    const paymentId = await this.paymentFor(orderId, idempotencyKey);
    await this.refunds.refund({
      orderId,
      paymentId,
      amountMinor,
      idempotencyKey,
      reason,
      actorId: staff.id,
    });
    const status = await this.repository.statusOf(paymentId);
    return {
      refundedMinor: (await this.repository.refundedMinor(orderId)) ?? 0,
      paymentState: storedValue(PAYMENT_STATUSES, status, 'payment status'),
    };
  }

  /** A repeated request goes where it went; a new one to a payment with money still in it. */
  private async paymentFor(orderId: string, idempotencyKey: string): Promise<string> {
    const taken = await this.repository.takenPayments(orderId);
    const used = await this.repository.paymentUnder(idempotencyKey);
    const target =
      taken.find((payment) => String(payment._id) === used) ??
      taken.find((payment) => payment.status !== 'refunded') ??
      taken[0];
    // Cash still due was never taken, so there is nothing to give back.
    if (!target) throw new DomainError(409, 'OVER_REFUNDABLE');
    return String(target._id);
  }
}
