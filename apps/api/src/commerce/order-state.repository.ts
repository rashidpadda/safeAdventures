/**
 * Every change to an order, its seats and its holds that two requests could race for. Each is one
 * conditional update or one transaction, so the database decides who wins.
 */
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';
import { TransactionRunner } from '../admin/platform/transaction-runner';
import { Hold, Inventory, Order, Payment } from '../schemas';
import { ClosureRepository } from './closures/closure.repository';
import { FREE_SEATS } from './free-seats';
import { PromoUseRepository } from './promos/promo-use.repository';

/** A cancel that died without releasing its claim can be taken over after this long. */
const CLAIM_MINUTES = 5;
/** Orders that have taken no money yet. */
export const OPEN_STATUSES = ['pending_payment', 'failed'];
/** Payments that money can still be applied to. A refunded payment never comes back. */
export const APPLICABLE_PAYMENT_STATUSES = ['requires_action', 'failed', 'cancelled'];

/** What a caller adds to a closing: a reason, and writes that must succeed or fail with it. */
export interface Closing {
  cancelReason?: string;
  alongside?: (session: ClientSession) => Promise<void>;
}

export interface SeatRequest {
  productId: string;
  variantId: string;
  date: string;
  slot: string;
  seatQty: number;
}

const reasonOf = ({ cancelReason }: Closing) => (cancelReason ? { cancelReason } : {});

@Injectable()
export class OrderStateRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @InjectModel(Inventory.name) private readonly inventory: Model<Inventory>,
    @InjectModel(Hold.name) private readonly holds: Model<Hold>,
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
    private readonly closures: ClosureRepository,
    private readonly promoUses: PromoUseRepository,
  ) {}

  /** Seats under unexpired holds. Expired holds count as free even before they are swept. */
  async activeQty(variantId: string, date: string, slot: string, session?: ClientSession) {
    const query = this.holds.find({ variantId, date, slot, expiresAt: { $gt: new Date() } });
    if (session) query.session(session);
    const rows = await query.lean();
    return rows.reduce((sum, row) => sum + row.qty, 0);
  }

  async releaseHolds(orderId: string, session: ClientSession) {
    const holds = await this.holds.find({ orderId }).session(session);
    for (const hold of holds) {
      await this.holds.deleteOne({ _id: hold._id }).session(session);
      await this.recountHeld(hold.variantId, hold.date, hold.slot, session);
    }
  }

  /** The cart's unpaid orders, pending or expired, that no checkout has replaced yet. */
  async replaceableIds(cartId: string, session?: ClientSession): Promise<string[]> {
    const query = this.orders.find({
      cartId,
      status: { $in: OPEN_STATUSES },
      supersededAt: null,
    });
    if (session) query.session(session);
    const older = await query.select('_id').lean();
    return older.map((order) => String(order._id));
  }

  /**
   * Marks those orders as replaced by a new checkout: their seats are released and they can never
   * be confirmed. `keep` are orders Stripe says were paid: their webhook still confirms them.
   */
  async supersede(cartId: string, keep: string[], session: ClientSession) {
    const older = await this.replaceableIds(cartId, session);
    const ids = older.filter((orderId) => !keep.includes(orderId));
    for (const orderId of ids) await this.releaseHolds(orderId, session);
    await this.promoUses.release(ids, session);
    await this.orders.updateMany(
      { _id: { $in: ids } },
      { $set: { status: 'failed', supersededAt: new Date() } },
      { session },
    );
  }

  /** Closes an order that has taken no money. False when it is no longer open. */
  async closeUnpaid(orderId: string, status: string, closing: Closing = {}): Promise<boolean> {
    return this.transactions.run(async (session) => {
      const closed = await this.orders.updateOne(
        { _id: orderId, status: { $in: OPEN_STATUSES } },
        { $set: { status, ...reasonOf(closing) } },
        { session },
      );
      if (closed.matchedCount === 0) return false;
      await closing.alongside?.(session);
      await this.releaseHolds(orderId, session);
      await this.promoUses.release([orderId], session);
      await this.payments.updateMany(
        { orderId, status: { $in: APPLICABLE_PAYMENT_STATUSES } },
        { $set: { status: 'failed' } },
        { session },
      );
      return true;
    });
  }

  /** One cancel at a time per paid order. False when another call holds it or it is closed. */
  /** When the claim was taken, which also says whose it is; null when someone else has it. */
  claimCancel(orderId: string): Promise<Date | null> {
    return this.claim(orderId, { status: { $in: ['paid', 'confirmed'] } });
  }

  /** The same claim for moving money of a booking, whatever its state. */
  claimMoney(orderId: string): Promise<Date | null> {
    return this.claim(orderId, {});
  }

  /** Only the holder's own: a claim taken over is not this request's to give up. */
  async releaseCancel(orderId: string, claimedAt: Date) {
    await this.orders.updateOne(
      { _id: orderId, cancellingAt: claimedAt },
      { $unset: { cancellingAt: 1 } },
    );
  }

  private async claim(orderId: string, where: object): Promise<Date | null> {
    const claimedAt = new Date();
    const stale = new Date(claimedAt.getTime() - CLAIM_MINUTES * 60 * 1000);
    const claimed = await this.orders.updateOne(
      { _id: orderId, ...where, $or: [{ cancellingAt: null }, { cancellingAt: { $lt: stale } }] },
      { $set: { cancellingAt: claimedAt } },
    );
    return claimed.modifiedCount === 1 ? claimedAt : null;
  }

  /** Gives back the booked seats and closes a claimed order. */
  async closeCancelled(
    orderId: string,
    status: 'cancelled' | 'refunded',
    items: SeatRequest[],
    note: { at: string; text: string; author: string },
    closing: Closing = {},
  ) {
    await this.transactions.run(async (session) => {
      const closed = await this.orders.updateOne(
        { _id: orderId, status: { $in: ['paid', 'confirmed'] } },
        {
          $set: { status, ...reasonOf(closing) },
          $unset: { cancellingAt: 1 },
          $push: { notes: note },
        },
        { session },
      );
      if (closed.matchedCount === 0) return;
      await closing.alongside?.(session);
      for (const item of items) {
        const { variantId, date, slot, seatQty } = item;
        await this.inventory.updateOne(
          { variantId, date, slot, booked: { $gte: seatQty } },
          { $inc: { booked: -seatQty } },
          { session },
        );
      }
      await this.payments.updateMany(
        { orderId, status: 'due' },
        { $set: { status: 'cancelled' } },
        { session },
      );
    });
  }

  /**
   * Books every item, from the order's own hold or from free seats. False when one item has no
   * seats: the caller must then abort the transaction.
   */
  async takeSeats(orderId: string, items: SeatRequest[], session: ClientSession) {
    for (const { productId, variantId, date, slot, seatQty } of items) {
      const where = { variantId, date, slot };
      const hold = await this.holds.findOneAndDelete(
        { ...where, orderId, expiresAt: { $gt: new Date() } },
        { session },
      );
      if (hold) {
        await this.inventory.updateOne(
          where,
          { $inc: { held: -hold.qty, booked: hold.qty } },
          { session },
        );
        continue;
      }
      // A hold taken before a day was closed is honoured; new seats are not given.
      if (await this.closures.closureOn(productId, date, session)) return false;
      await this.recountHeld(variantId, date, slot, session);
      const booked = await this.inventory.updateOne(
        { ...where, blocked: false, $expr: { $gte: [FREE_SEATS, seatQty] } },
        { $inc: { booked: seatQty } },
        { session },
      );
      if (booked.modifiedCount === 0) return false;
    }
    await this.releaseHolds(orderId, session);
    return true;
  }

  /** Removes one expired hold and its seats together. False when none is left. */
  async expireOneHold(): Promise<boolean> {
    return this.transactions.run(async (session) => {
      const hold = await this.holds.findOneAndDelete(
        { expiresAt: { $lte: new Date() } },
        { session },
      );
      if (!hold) return false;
      await this.recountHeld(hold.variantId, hold.date, hold.slot, session);
      const { orderId } = hold;
      if ((await this.holds.countDocuments({ orderId }).session(session)) === 0) {
        await this.orders.updateOne(
          { _id: orderId, status: 'pending_payment' },
          { $set: { status: 'failed', holdExpiredAt: new Date() } },
          { session },
        );
        await this.promoUses.release([orderId], session);
        await this.payments.updateOne(
          { orderId, status: 'requires_action' },
          { $set: { status: 'failed' } },
          { session },
        );
      }
      return true;
    });
  }

  private async recountHeld(variantId: string, date: string, slot: string, session: ClientSession) {
    const held = await this.activeQty(variantId, date, slot, session);
    await this.inventory.updateOne({ variantId, date, slot }, { $set: { held } }, { session });
  }
}
