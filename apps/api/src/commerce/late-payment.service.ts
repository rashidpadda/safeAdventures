/**
 * A payment that arrives for a booking we can no longer give: cancelled, or sold out after the hold
 * expired. The money goes back and the guest is told. A failure throws, so Stripe sends the event
 * again; the refund key stops a second refund.
 */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { formatMoney } from '@safeadventures/shared';
import { Model } from 'mongoose';
import Stripe from 'stripe';
import { MailService } from '../notifications/mail.service';
import { Order, Payment } from '../schemas';
import { APPLICABLE_PAYMENT_STATUSES } from './order-state.repository';

@Injectable()
export class LatePaymentService {
  private readonly logger = new Logger(LatePaymentService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly mail: MailService,
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
  ) {}

  async refund(paymentId: string, providerRef: string, eventId: string) {
    const payment = await this.payments.findById(paymentId).lean();
    if (!payment) return;
    if (payment.provider === 'stripe' && providerRef.startsWith('pi_')) {
      const stripe = new Stripe(this.config.get<string>('STRIPE_SECRET_KEY') ?? '');
      await stripe.refunds.create(
        { payment_intent: providerRef, amount: payment.amountMinor },
        { idempotencyKey: `late-${paymentId}` },
      );
    }
    // Recorded only now: until the refund succeeded the event has to be accepted again.
    const recorded = await this.payments.updateOne(
      { _id: paymentId, status: { $in: APPLICABLE_PAYMENT_STATUSES } },
      { $set: { status: 'refunded', providerRef }, $addToSet: { rawEventIds: eventId } },
    );
    if (recorded.modifiedCount === 0) return;
    await this.tellGuest(payment.orderId, payment.amountMinor);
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
