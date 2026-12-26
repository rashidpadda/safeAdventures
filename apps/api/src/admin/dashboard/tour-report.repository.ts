/** What the per-tour report is counted from: the range's orders, their payments and the seats. */
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type TourReportQuery } from '@safeadventures/shared';
import { Model, Types } from 'mongoose';
import { closedCheck } from '../../commerce/closures/closure-rules';
import { ClosureRepository } from '../../commerce/closures/closure.repository';
import { Inventory, Order, Payment, Variant } from '../../schemas';

/** Orders that may hold money of ours; the shared rule decides what each one counts for. */
const EARNING = ['paid', 'confirmed', 'cancelled', 'refunded', 'partially_refunded'];

export interface StoredTourOrder {
  _id: Types.ObjectId;
  status: string;
  refundedMinor?: number;
  items: {
    productId: string;
    title: { en: string };
    date: string;
    slot: string;
    pax: { adult: number; child: number; infant: number };
    lineTotalMinor: number;
  }[];
}

export interface TourSeats {
  productId: string;
  capacity: number;
  booked: number;
}

@Injectable()
export class TourReportRepository {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
    @InjectModel(Inventory.name) private readonly inventory: Model<Inventory>,
    @InjectModel(Variant.name) private readonly variants: Model<Variant>,
    private readonly closures: ClosureRepository,
  ) {}

  /** Orders with a trip in the range, up to `limit`. */
  orderRows({ from, to }: TourReportQuery, limit: number): Promise<StoredTourOrder[]> {
    return this.orders
      .find({
        status: { $in: EARNING },
        firstTripDate: { $lte: to },
        lastTripDate: { $gte: from },
      })
      .limit(limit)
      .select(
        'status refundedMinor items.productId items.title items.date items.slot items.pax ' +
          'items.lineTotalMinor',
      )
      .lean<StoredTourOrder[]>();
  }

  paymentRows(orderIds: string[]) {
    return this.payments
      .find({ orderId: { $in: orderIds } })
      .select('orderId status amountMinor')
      .lean<{ orderId: string; status: string; amountMinor: number }[]>();
  }

  /**
   * Seats on offer and taken for each tour over the range. Blocked departures and closed days
   * offer none.
   */
  async seats({ from, to }: TourReportQuery): Promise<TourSeats[]> {
    const rows = await this.inventory.aggregate<{
      _id: { variantId: string; date: string };
      capacity: number;
      booked: number;
    }>([
      { $match: { date: { $gte: from, $lte: to }, blocked: { $ne: true } } },
      {
        $group: {
          _id: { variantId: '$variantId', date: '$date' },
          capacity: { $sum: '$capacity' },
          booked: { $sum: '$booked' },
        },
      },
    ]);
    const variants = await this.variants
      .find({ _id: { $in: [...new Set(rows.map((row) => row._id.variantId))] } })
      .select('productId')
      .lean();
    const productOf = new Map(variants.map((row) => [String(row._id), row.productId]));
    const isClosed = closedCheck(await this.closures.records({ from, to }));
    return rows.flatMap(({ _id, capacity, booked }) => {
      const productId = productOf.get(_id.variantId);
      return productId && !isClosed(productId, _id.date) ? [{ productId, capacity, booked }] : [];
    });
  }
}
