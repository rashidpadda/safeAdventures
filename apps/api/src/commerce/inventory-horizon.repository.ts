import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, mongo, Types } from 'mongoose';
import { Inventory, Product, SiteSetting, Variant } from '../schemas';

/** Tours read at a time; their packages come in one query. */
const TOUR_BATCH = 100;
const DUPLICATE_KEY = 11000;
const LAST_FILL_KEY = 'inventoryHorizon';

export interface StockedVariant {
  _id: Types.ObjectId;
  slots: string[];
  capacity: number;
  cutoffMinutes: number;
}

/** The last complete fill: the Gulf day it ran on and how far ahead it reached. */
export interface HorizonFill {
  day: string;
  horizonDays: number;
}

export interface NewSlot {
  variantId: string;
  date: string;
  slot: string;
  capacity: number;
  cutoffMinutes: number;
}

/**
 * Another run inserting the same rows first is the outcome wanted, not a failure. A write concern
 * error is one even then, and arrives with no write errors of its own.
 */
function isOnlyDuplicates(error: unknown): error is mongo.MongoBulkWriteError {
  if (!(error instanceof mongo.MongoBulkWriteError)) return false;
  const writeErrors = [error.writeErrors].flat();
  return (
    writeErrors.length > 0 &&
    writeErrors.every((writeError) => writeError.code === DUPLICATE_KEY) &&
    !error.result.getWriteConcernError()
  );
}

@Injectable()
export class InventoryHorizonRepository {
  constructor(
    @InjectModel(Product.name) private readonly products: Model<Product>,
    @InjectModel(Variant.name) private readonly variants: Model<Variant>,
    @InjectModel(Inventory.name) private readonly inventory: Model<Inventory>,
    @InjectModel(SiteSetting.name) private readonly settings: Model<SiteSetting>,
  ) {}

  async lastFill(): Promise<HorizonFill | null> {
    const row = await this.settings.findOne({ key: LAST_FILL_KEY }).select('data').lean();
    const { day, horizonDays } = row?.data ?? {};
    return typeof day === 'string' && typeof horizonDays === 'number' ? { day, horizonDays } : null;
  }

  async markFilled(fill: HorizonFill): Promise<void> {
    await this.settings.updateOne(
      { key: LAST_FILL_KEY },
      { $set: { data: fill } },
      { upsert: true },
    );
  }

  /** The packages of every tour that is not deleted, hidden ones included. */
  async *variantBatches(): AsyncGenerator<StockedVariant[]> {
    let lastId: Types.ObjectId | undefined;
    for (;;) {
      const tours = await this.products
        .find({ deletedAt: null, ...(lastId && { _id: { $gt: lastId } }) })
        .sort({ _id: 1 })
        .limit(TOUR_BATCH)
        .select('_id')
        .lean();
      if (tours.length === 0) return;
      lastId = tours[tours.length - 1]._id;
      yield await this.variants
        .find({ productId: { $in: tours.map((tour) => String(tour._id)) } })
        .select('slots capacity cutoffMinutes')
        .lean<StockedVariant[]>();
    }
  }

  /**
   * Inserts the rows that do not exist yet and returns how many. An existing row is never written,
   * so Mongoose's own timestamps (which would touch `updatedAt`) are switched off.
   */
  async insertMissing(rows: NewSlot[]): Promise<number> {
    if (rows.length === 0) return 0;
    const now = new Date();
    const operations = rows.map(({ variantId, date, slot, capacity, cutoffMinutes }) => ({
      updateOne: {
        filter: { variantId, date, slot },
        update: {
          $setOnInsert: {
            capacity,
            cutoffMinutes,
            booked: 0,
            held: 0,
            blocked: false,
            createdAt: now,
            updatedAt: now,
          },
        },
        upsert: true,
        timestamps: false,
      },
    }));
    try {
      const result = await this.inventory.bulkWrite(operations, { ordered: false });
      return result.upsertedCount;
    } catch (error) {
      if (isOnlyDuplicates(error)) return error.result.upsertedCount;
      throw error;
    }
  }
}
