import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { Order, Payment, Refund } from '../../schemas';

/** Payments that hold, or held, money of the guest's. */
const TAKEN = ['paid', 'partially_refunded', 'refunded'];

@Injectable()
export class OrderRefundRepository {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
    @InjectModel(Refund.name) private readonly refunds: Model<Refund>,
  ) {}

  /** What has been given back on the order so far; null when there is no such order. */
  async refundedMinor(orderId: string): Promise<number | null> {
    if (!isValidObjectId(orderId)) return null;
    const order = await this.orders.findById(orderId).select('refundedMinor').lean();
    return order ? (order.refundedMinor ?? 0) : null;
  }

  takenPayments(orderId: string) {
    return this.payments
      .find({ orderId, status: { $in: TAKEN } })
      .sort({ createdAt: 1, _id: 1 })
      .select('status amountMinor')
      .lean();
  }

  /** The payment a request of this key already went to. */
  async paymentUnder(idempotencyKey: string): Promise<string | undefined> {
    const entry = await this.refunds.findOne({ idempotencyKey }).select('paymentId').lean();
    return entry?.paymentId;
  }

  async statusOf(paymentId: string): Promise<string> {
    return (await this.payments.findById(paymentId).select('status').lean())?.status ?? '';
  }
}
