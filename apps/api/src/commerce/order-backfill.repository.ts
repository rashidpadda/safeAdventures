import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Order, Payment } from '../schemas';
import type { OrderFacts } from './order-facts';

export interface UnfilledOrder {
  _id: Types.ObjectId;
  email: string;
  items: { date: string }[];
  notes?: { text: string; author: string }[];
}

export interface ReturnedPayment {
  orderId: string;
  status: string;
  amountMinor: number;
}

export interface Backfill {
  orderId: Types.ObjectId;
  facts: OrderFacts;
  refundedMinor: number;
}

@Injectable()
export class OrderBackfillRepository {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
  ) {}

  /** The next orders without their facts, after `lastId`. */
  unfilled(limit: number, lastId?: Types.ObjectId): Promise<UnfilledOrder[]> {
    return this.orders
      .find({ firstTripDate: null, ...(lastId && { _id: { $gt: lastId } }) })
      .sort({ _id: 1 })
      .limit(limit)
      .select('email items.date notes.text notes.author')
      .lean<UnfilledOrder[]>();
  }

  /** Payments of these orders that gave money back. */
  returnedPayments(orderIds: string[]): Promise<ReturnedPayment[]> {
    return this.payments
      .find({
        orderId: { $in: orderIds },
        status: { $in: ['refunded', 'partially_refunded'] },
      })
      .select('orderId status amountMinor')
      .lean<ReturnedPayment[]>();
  }

  /**
   * Fills only what is still missing. `$max` keeps an amount a refund recorded while this ran, and
   * `updatedAt` is left alone: nothing about the booking changed.
   */
  async fill(backfills: Backfill[]): Promise<number> {
    if (backfills.length === 0) return 0;
    const result = await this.orders.bulkWrite(
      backfills.map(({ orderId, facts, refundedMinor }) => ({
        updateOne: {
          filter: { _id: orderId, firstTripDate: null },
          update: { $set: facts, $max: { refundedMinor } },
          timestamps: false,
        },
      })),
      { ordered: false },
    );
    return result.modifiedCount;
  }
}
