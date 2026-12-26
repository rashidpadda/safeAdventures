import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { PaymentList, PaymentType } from '@safeadventures/shared';
import { Model, Types, type PipelineStage } from 'mongoose';
import { Order, Payment, Refund } from '../../schemas';
import { containing, startingWith } from '../platform/pagination';
import type { MoneyFilters } from './payment-list.query';

const TAKEN = ['paid', 'partially_refunded', 'refunded'];

/** A payment or a refund, in one shape. */
export interface MoneyRow {
  _id: Types.ObjectId;
  type: PaymentType;
  orderId: string;
  /** The payment itself, or the one a refund went back to. */
  paymentId: Types.ObjectId | string;
  amountMinor: number;
  status: string;
  provider?: string;
  when: Date;
}

export interface OrderOfMoney {
  _id: Types.ObjectId;
  reference: string;
  contact?: { name?: string };
  refundedMinor?: number;
}

const paymentShape = {
  type: { $literal: 'payment' },
  orderId: 1,
  paymentId: '$_id',
  amountMinor: 1,
  status: 1,
  provider: 1,
  when: { $ifNull: ['$paidAt', '$createdAt'] },
};
const refundShape = {
  type: { $literal: 'refund' },
  orderId: 1,
  paymentId: 1,
  amountMinor: 1,
  status: { $literal: 'refunded' },
  when: '$createdAt',
};
const NOTHING: PipelineStage.Match = { $match: { _id: null } };

const sumWhere = (type: PaymentType, statuses: string[]) => ({
  $sum: {
    $cond: [
      { $and: [{ $eq: ['$type', type] }, { $in: ['$status', statuses] }] },
      '$amountMinor',
      0,
    ],
  },
});

@Injectable()
export class PaymentListRepository {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
    @InjectModel(Refund.name) private readonly refunds: Model<Refund>,
  ) {}

  /** One page, newest first, with the count and sums of everything that matches. */
  async page(filters: MoneyFilters, window: { skip: number; limit: number }, q?: string) {
    const [found] = await this.payments.aggregate<{
      rows: MoneyRow[];
      sums: (PaymentList['totals'] & { total: number })[];
    }>([
      ...this.merged(filters, q),
      {
        $facet: {
          rows: [
            { $sort: { when: -1, _id: -1 } },
            { $skip: window.skip },
            { $limit: window.limit },
          ],
          sums: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                collectedMinor: sumWhere('payment', TAKEN),
                refundedMinor: sumWhere('refund', ['refunded']),
                dueMinor: sumWhere('payment', ['due']),
              },
            },
          ],
        },
      },
    ]);
    const { total = 0, collectedMinor = 0, refundedMinor = 0, dueMinor = 0 } = found.sums[0] ?? {};
    return { rows: found.rows, total, totals: { collectedMinor, refundedMinor, dueMinor } };
  }

  /** Everything that matches, newest first, up to `limit`. */
  matching(filters: MoneyFilters, limit: number, q?: string): Promise<MoneyRow[]> {
    return this.payments.aggregate<MoneyRow>([
      ...this.merged(filters, q),
      { $sort: { when: -1, _id: -1 } },
      { $limit: limit },
    ]);
  }

  ordersOf(orderIds: string[]): Promise<OrderOfMoney[]> {
    return this.orders
      .find({ _id: { $in: orderIds } })
      .select('reference contact.name refundedMinor')
      .lean<OrderOfMoney[]>();
  }

  /** Every payment of these orders: what a refund went back to and what is left to give. */
  paymentsOf(orderIds: string[]) {
    return this.payments
      .find({ orderId: { $in: orderIds } })
      .select('orderId status amountMinor provider')
      .lean<
        {
          _id: Types.ObjectId;
          orderId: string;
          status: string;
          amountMinor: number;
          provider: string;
        }[]
      >();
  }

  /** What each order has asked back and not had confirmed. */
  async pendingRefunds(orderIds: string[]): Promise<Map<string, number>> {
    const rows = await this.refunds.aggregate<{ _id: string; amountMinor: number }>([
      { $match: { orderId: { $in: orderIds }, status: 'pending' } },
      { $group: { _id: '$orderId', amountMinor: { $sum: '$amountMinor' } } },
    ]);
    return new Map(rows.map((row) => [row._id, row.amountMinor]));
  }

  /**
   * Only the money of bookings whose reference starts with the text, or whose guest's name holds
   * it. Done inside the query, so every match is counted however many there are.
   */
  private searched(q: string): PipelineStage[] {
    const orderKey = { $convert: { input: '$orderId', to: 'objectId', onError: null } };
    const match = [
      { 'order.reference': startingWith(q.toUpperCase()) },
      { 'order.contact.name': containing(q) },
    ];
    return [
      { $addFields: { orderKey } },
      {
        $lookup: {
          from: this.orders.collection.name,
          localField: 'orderKey',
          foreignField: '_id',
          as: 'order',
        },
      },
      { $match: { $or: match } },
      { $project: { orderKey: 0, order: 0 } },
    ];
  }

  private merged({ payments, refunds }: MoneyFilters, q?: string): PipelineStage[] {
    return [
      payments ? { $match: payments } : NOTHING,
      { $project: paymentShape },
      {
        $unionWith: {
          coll: this.refunds.collection.name,
          pipeline: [refunds ? { $match: refunds } : NOTHING, { $project: refundShape }],
        },
      },
      ...(q ? this.searched(q) : []),
    ] as PipelineStage[];
  }
}
