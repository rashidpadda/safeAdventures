/**
 * A payment that arrives for a booking we can no longer give: cancelled, replaced by a newer
 * checkout, or sold out after the hold expired. The money goes back and the guest is told. A
 * failure throws, so Stripe sends the event again.
 */
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { formatMoney } from '@safeadventures/shared';
import { Model } from 'mongoose';
import { ProviderFailedError, RefundService } from '../admin/refunds/refund.service';
import { MailService } from '../notifications/mail.service';
import { OrderStateRepository } from './order-state.repository';
import { Order, Payment } from '../schemas';

@Injectable()
export class LatePaymentService {
  private readonly logger = new Logger(LatePaymentService.name);

  constructor(
    private readonly refunds: RefundService,
    private readonly state: OrderStateRepository,
    private readonly mail: MailService,
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
  ) {}

  async refund(paymentId: string, providerRef: string, eventId: string) {
    const payment = await this.payments.findById(paymentId).lean();
    if (!payment) return;
    // Recorded only once the money has left: until then the event has to be accepted again.
    const isSentNow = await this.sendBack(payment, paymentId, providerRef);
    await this.payments.updateOne({ _id: paymentId }, { $addToSet: { rawEventIds: eventId } });
    if (isSentNow) await this.tellGuest(payment.orderId, payment.amountMinor);
  }

  private async sendBack(
    payment: { orderId: string; amountMinor: number },
    paymentId: string,
    providerRef: string,
  ): Promise<boolean> {
    // Two deliveries of one payment must not both be sending: the second is sent again later.
    const claimedAt = await this.state.claimMoney(payment.orderId);
    if (!claimedAt) throw new Error(`Refund of order ${payment.orderId} is already in progress`);
    try {
      return await this.refunds.refund({
        claimedAt,
        orderId: payment.orderId,
        paymentId,
        amountMinor: payment.amountMinor,
        idempotencyKey: `late-${paymentId}`,
        reason: 'Payment arrived after the booking closed',
        actorId: 'system',
        providerRef,
      });
    } catch (error) {
      // A server error, as before: Stripe sends the event again.
      throw error instanceof ProviderFailedError ? error.cause : error;
    } finally {
      await this.state.releaseCancel(payment.orderId, claimedAt);
    }
  }

  private async tellGuest(orderId: string, amountMinor: number) {
    const amount = formatMoney(amountMinor, 'AED', 'en');
    const note = {
      at: new Date().toISOString(),
      text: `Late payment refunded ${amount}`,
      author: 'system',
    };
    const order = await this.orders.findByIdAndUpdate(orderId, { $push: { notes: note } }).lean();
    if (!order) return;
    try {
      await this.mail.sendBooking({
        to: order.email,
        name: order.contact.name,
        reference: order.reference,
        total: `Refunded ${amount}`,
        lines: [
          'Your payment reached us after this booking had closed, so the booking is not confirmed.',
          'We have refunded the full amount to the card you paid with.',
        ],
        heading: 'Payment refunded',
        preview: `safeAdventures ${order.reference}: payment refunded`,
        footer: 'Please quote your booking reference if you contact us.',
      });
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : 'Refund email failed');
    }
  }
}
