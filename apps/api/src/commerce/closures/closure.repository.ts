import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession } from 'mongoose';
import { Model } from 'mongoose';
import { Closure } from '../../schemas';
import { closedDatesOf, type Closed, type ClosureRecord } from './closure-rules';

/** `reason`: a text sets it, `null` clears it, left out keeps it. */
export interface ClosureChange {
  productId: string | null;
  date: string;
  isClosed: boolean;
  reason?: string | null;
}

@Injectable()
export class ClosureRepository {
  constructor(@InjectModel(Closure.name) private readonly closures: Model<Closure>) {}

  /** The closed days of a tour between two dates, both included. */
  async closedDates(
    productId: string,
    { from, to }: { from: string; to: string },
    session?: ClientSession,
  ): Promise<Map<string, Closed>> {
    const records = await this.closures
      .find({ date: { $gte: from, $lte: to }, productId: { $in: [productId, null] } })
      .select('productId date isClosed reason')
      .session(session ?? null)
      .lean<ClosureRecord[]>();
    return closedDatesOf(records);
  }

  /** Every record between two dates, for reports over all tours. */
  records({ from, to }: { from: string; to: string }): Promise<ClosureRecord[]> {
    return this.closures
      .find({ date: { $gte: from, $lte: to } })
      .select('productId date isClosed reason')
      .lean<ClosureRecord[]>();
  }

  async closureOn(
    productId: string,
    date: string,
    session?: ClientSession,
  ): Promise<Closed | null> {
    const closed = await this.closedDates(productId, { from: date, to: date }, session);
    return closed.get(date) ?? null;
  }

  async set(changes: ClosureChange[], session: ClientSession): Promise<void> {
    if (changes.length === 0) return;
    await this.closures.bulkWrite(
      changes.map(({ productId, date, isClosed, reason }) => ({
        updateOne: {
          filter: { productId, date },
          update: {
            $set: { isClosed, ...(typeof reason === 'string' && { reason }) },
            ...(reason === null && { $unset: { reason: 1 } }),
          },
          upsert: true,
        },
      })),
      { session },
    );
  }

  /** Every tour, those opened by their own record included: the later decision stands. */
  async closeAllTours(dates: string[], reason: string, session: ClientSession): Promise<void> {
    await this.closures.deleteMany({ date: { $in: dates }, productId: { $ne: null } }, { session });
    await this.set(
      dates.map((date) => ({ productId: null, date, isClosed: true, reason })),
      session,
    );
  }
}
