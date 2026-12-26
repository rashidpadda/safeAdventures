import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { PromoGuest, PromoRules } from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { Model } from 'mongoose';
import { Order, Promo } from '../../schemas';

/** Bookings that went through, whatever was given back since in part. */
const BOOKED = ['paid', 'confirmed', 'partially_refunded'];

export type StoredPromo = PromoRules & { code: string; type: 'percent' | 'fixed' };

/**
 * The uses of a code (D5). `usedCount` counts the uses taken: reserved by a checkout in progress
 * or spent. Every change is one conditional write, so the limit holds under parallel checkouts, and
 * none of them touches `updatedAt`: a use is not an edit.
 */
@Injectable()
export class PromoUseRepository {
  constructor(
    @InjectModel(Promo.name) private readonly promos: Model<Promo>,
    @InjectModel(Order.name) private readonly orders: Model<Order>,
  ) {}

  find(code: string, session?: ClientSession): Promise<StoredPromo | null> {
    return this.promos
      .findOne({ code })
      .session(session ?? null)
      .lean<StoredPromo>();
  }

  /** Whether a checkout of this cart still in progress has a use of the code. */
  async isHeldBy(cartId: string, code: string): Promise<boolean> {
    const held = { cartId, promoCode: code, promoUse: 'held', status: 'pending_payment' };
    return (await this.orders.exists(held)) !== null;
  }

  /** False when no use is left. */
  async take(code: string, session: ClientSession): Promise<boolean> {
    const result = await this.promos.updateOne(
      { code, $expr: { $lt: ['$usedCount', '$usageLimit'] } },
      { $inc: { usedCount: 1 } },
      { session, timestamps: false },
    );
    return result.modifiedCount === 1;
  }

  /** Counts a use even with none left: for a booking the guest has already paid for. */
  async takeBeyondLimit(code: string, session: ClientSession): Promise<void> {
    await this.promos.updateOne(
      { code },
      { $inc: { usedCount: 1 } },
      { session, timestamps: false },
    );
  }

  async addNote(orderId: string, text: string, session: ClientSession): Promise<void> {
    const note = { at: new Date().toISOString(), text, author: 'system' };
    await this.orders.updateOne({ _id: orderId }, { $push: { notes: note } }, { session });
  }

  /** Gives back the uses these orders had reserved. Safe to repeat. */
  async release(orderIds: string[], session: ClientSession): Promise<void> {
    for (const orderId of orderIds) {
      const order = await this.orders.findOneAndUpdate(
        { _id: orderId, promoUse: 'held' },
        { $set: { promoUse: 'released' } },
        { session, projection: { promoCode: 1 } },
      );
      if (!order) continue;
      await this.promos.updateOne(
        { code: order.promoCode, usedCount: { $gt: 0 } },
        { $inc: { usedCount: -1 } },
        { session, timestamps: false },
      );
    }
  }

  async markHeld(orderId: string, session: ClientSession): Promise<void> {
    await this.orders.updateOne({ _id: orderId }, { $set: { promoUse: 'held' } }, { session });
  }

  /** What this guest has booked, counting a checkout of theirs still in progress. */
  async guestHistory(
    customerKey: string,
    code: string,
    session: ClientSession,
  ): Promise<PromoGuest> {
    const orders = await this.orders
      .find({
        customerKey,
        $or: [{ status: { $in: BOOKED } }, { status: 'pending_payment', promoUse: 'held' }],
      })
      .select('promoCode')
      .session(session)
      .lean<{ promoCode?: string }[]>();
    return {
      bookings: orders.length,
      uses: orders.filter((order) => order.promoCode === code).length,
    };
  }
}
