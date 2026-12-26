import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Order, Payment } from '../../schemas';

export interface StatsOrder {
  _id: Types.ObjectId;
  status: string;
  promoCode?: string;
  totals: { discountMinor: number };
  refundedMinor?: number;
}

export interface StatsPayment {
  orderId: string;
  status: string;
  amountMinor: number;
}

@Injectable()
export class PromoStatsRepository {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
  ) {}

  /** Orders started since then in one of these states, up to `limit`. */
  ordersSince(since: Date, statuses: readonly string[], limit: number): Promise<StatsOrder[]> {
    return this.orders
      .find({ status: { $in: statuses }, createdAt: { $gte: since } })
      .limit(limit)
      .select('status promoCode totals.discountMinor refundedMinor')
      .lean<StatsOrder[]>();
  }

  paymentsOf(orderIds: string[]) {
    return this.payments
      .find({ orderId: { $in: orderIds } })
      .select('orderId status amountMinor')
      .lean<StatsPayment[]>();
  }
}
