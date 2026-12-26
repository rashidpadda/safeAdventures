import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession } from 'mongoose';
import { Model, Types } from 'mongoose';
import { Inventory, Order, Product, Variant } from '../../schemas';
import type { CalendarPackage, DateRange } from './calendar.repository';
import type { Departure } from './departures';

/** Rows sent to the database in one write. */
const WRITE_BATCH = 1000;

export interface BookedOrder {
  _id: Types.ObjectId;
  reference: string;
  items: { productId: string; date: string; pax: { adult: number; child: number } }[];
}

@Injectable()
export class ClosingRepository {
  constructor(
    @InjectModel(Product.name) private readonly products: Model<Product>,
    @InjectModel(Variant.name) private readonly variants: Model<Variant>,
    @InjectModel(Inventory.name) private readonly inventory: Model<Inventory>,
    @InjectModel(Order.name) private readonly orders: Model<Order>,
  ) {}

  async allTourIds(): Promise<string[]> {
    const tours = await this.products.find({ deletedAt: null }).select('_id').lean();
    return tours.map((tour) => String(tour._id));
  }

  packagesOfTours(productIds: string[]) {
    return this.variants
      .find({ productId: { $in: productIds } })
      .select('kind slots capacity cutoffMinutes isActive')
      .lean<CalendarPackage[]>();
  }

  /** Blocks these departures on each date, storing the ones not stored yet. */
  async close(
    dates: string[],
    departures: Departure[],
    reason: string,
    session: ClientSession,
  ): Promise<void> {
    const operations = dates.flatMap((date) =>
      departures.map(({ variantId, slot, capacity, cutoffMinutes }) => ({
        updateOne: {
          filter: { variantId, date, slot },
          update: {
            $set: { blocked: true, reason },
            $setOnInsert: { capacity, cutoffMinutes, booked: 0, held: 0 },
          },
          upsert: true,
        },
      })),
    );
    for (let start = 0; start < operations.length; start += WRITE_BATCH) {
      const batch = operations.slice(start, start + WRITE_BATCH);
      await this.inventory.bulkWrite(batch, { session });
    }
  }

  /** Paid and confirmed bookings with a trip in the range; `productIds` narrows the trips. */
  bookingsIn({ from, to }: DateRange, productIds?: string[]): Promise<BookedOrder[]> {
    return this.orders
      .find({
        status: { $in: ['paid', 'confirmed'] },
        lastTripDate: { $gte: from },
        firstTripDate: { $lte: to },
        items: {
          $elemMatch: {
            date: { $gte: from, $lte: to },
            ...(productIds && { productId: { $in: productIds } }),
          },
        },
      })
      .sort({ firstTripDate: 1, _id: 1 })
      .select('reference items.productId items.date items.pax')
      .lean<BookedOrder[]>();
  }
}
