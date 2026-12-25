import { Injectable } from '@nestjs/common';
import type { ResendVoucherResponse } from '@safeadventures/shared';
import { bookingMail } from '../../commerce/booking-mail';
import { MailService } from '../../notifications/mail.service';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { OrderDetailRepository } from './order-detail.repository';

/** A booking that is still on. */
const WITH_VOUCHERS = ['paid', 'confirmed'];

@Injectable()
export class OrderVoucherService {
  constructor(
    private readonly orders: OrderDetailRepository,
    private readonly mail: MailService,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  async resend(orderId: string, staff: StaffMember): Promise<ResendVoucherResponse> {
    const order = await this.orders.order(orderId);
    if (!order) throw new DomainError(404, 'NOT_FOUND');
    const { vouchers } = await this.orders.related(order);
    if (!WITH_VOUCHERS.includes(order.status) || vouchers.length === 0) {
      throw new DomainError(409, 'NO_VOUCHER');
    }
    const paymentStatus = order.paymentMode === 'pay_on_arrival' ? 'due' : 'paid';
    // Checkout stores the order's address and the contact's as the same value.
    const addressed = { ...order, email: order.contact.email };
    const sent = await this.mail.sendBooking(bookingMail(addressed, vouchers, paymentStatus));
    await this.record(orderId, sent, staff);
    return { sent };
  }

  private record(orderId: string, sent: boolean, staff: StaffMember) {
    return this.transactions.run((session) =>
      this.audit.record(
        {
          actorId: staff.id,
          action: 'order.voucher',
          entity: 'order',
          entityId: orderId,
          details: { sent },
        },
        session,
      ),
    );
  }
}
