import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { Order, Payment, Refund } from '../../schemas';
import { isDuplicateKey } from '../platform/api-exception.filter';
import { TransactionRunner } from '../platform/transaction-runner';

/** A pending entry this old was abandoned by a request that died. */
export const ABANDONED_AFTER_MS = 5 * 60_000;

export interface RefundAsk {
  orderId: string;
  paymentId: string;
  idempotencyKey: string;
  amountMinor: number;
  /** What was taken for the order: together its refunds may never exceed this. */
  paidMinor: number;
  reason: string;
  actorId: string;
}

export interface RefundablePayment {
  _id: Types.ObjectId;
  orderId: string;
  provider: string;
  providerRef: string;
  status: string;
  amountMinor: number;
}

export interface PendingRefund {
  _id: Types.ObjectId;
  orderId: string;
  paymentId: string;
  idempotencyKey: string;
  amountMinor: number;
  reason: string;
  actorId: string;
  updatedAt: Date;
}

type RefundAmounts = Pick<RefundAsk, 'orderId' | 'paymentId' | 'amountMinor'>;

export type Reservation =
  | { kind: 'reserved'; refundId: string }
  | { kind: 'already_succeeded'; refundId: string }
  /** Another request holds it. */
  | { kind: 'in_progress' }
  /** The key already names a refund of another order, payment or amount. */
  | { kind: 'key_reused' }
  | { kind: 'over_cap' };

interface Entry {
  _id: Types.ObjectId;
  orderId: string;
  paymentId: string;
  amountMinor: number;
  status: string;
  updatedAt: Date;
}

@Injectable()
export class RefundRepository {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Refund.name) private readonly refunds: Model<Refund>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
    private readonly transactions: TransactionRunner,
  ) {}

  /** Claims the money for one refund before any of it moves. */
  async reserve(ask: RefundAsk): Promise<Reservation> {
    try {
      return await this.transactions.run((session) => this.reserveIn(ask, session));
    } catch (error) {
      // The same key arrived for another order at the same moment.
      if (isDuplicateKey(error)) return { kind: 'key_reused' };
      throw error;
    }
  }

  /** Whether the money claim taken then is still on the order. */
  async holdsClaim(orderId: string, claimedAt: Date): Promise<boolean> {
    return (await this.orders.exists({ _id: orderId, cancellingAt: claimedAt })) !== null;
  }

  async markSending(refundId: string): Promise<void> {
    await this.refunds.updateOne({ _id: refundId }, { $set: { updatedAt: new Date() } });
  }

  /** What an order has had back under the keys starting with this. */
  async succeededUnder(orderId: string, keyPrefix: string): Promise<number> {
    const rows = await this.refunds
      .find({ orderId, status: 'succeeded' })
      .select('idempotencyKey amountMinor')
      .lean();
    return rows
      .filter((row) => row.idempotencyKey.startsWith(keyPrefix))
      .reduce((sum, row) => sum + row.amountMinor, 0);
  }

  /** Orders with a refund left unsettled since before then. */
  async ordersPendingSince(before: Date, limit: number): Promise<string[]> {
    const rows = await this.refunds.aggregate<{ _id: string }>([
      { $match: { status: 'pending', updatedAt: { $lt: before } } },
      { $group: { _id: '$orderId' } },
      { $limit: limit },
    ]);
    return rows.map((row) => row._id);
  }

  /** The order's refunds that were asked for and not yet settled. */
  pendingOf(orderId: string): Promise<PendingRefund[]> {
    return this.refunds
      .find({ orderId, status: 'pending' })
      .select('orderId paymentId idempotencyKey amountMinor reason actorId updatedAt')
      .lean<PendingRefund[]>();
  }

  /** Every payment record of an order. */
  paymentsOf(orderId: string): Promise<RefundablePayment[]> {
    return this.payments
      .find({ orderId })
      .select('orderId provider providerRef status amountMinor')
      .lean<RefundablePayment[]>();
  }

  /** What the ledger has already sent back to one payment. */
  async returnedTo(paymentId: string, session?: ClientSession): Promise<number> {
    const rows = await this.refunds
      .find({ paymentId, status: 'succeeded' })
      .select('amountMinor')
      .session(session ?? null)
      .lean();
    return rows.reduce((sum, row) => sum + row.amountMinor, 0);
  }

  /** The money left: adds it to the order and marks how much of the payment is gone. */
  async recordReturn(
    { orderId, paymentId, amountMinor }: RefundAmounts,
    providerRef: string,
    session: ClientSession,
  ): Promise<void> {
    await this.orders.updateOne(
      { _id: orderId },
      { $inc: { refundedMinor: amountMinor } },
      { session },
    );
    const returned = await this.returnedTo(paymentId, session);
    const payment = await this.payments.findById(paymentId).session(session);
    if (!payment) return;
    payment.status = returned < payment.amountMinor ? 'partially_refunded' : 'refunded';
    payment.providerRef = providerRef;
    await payment.save({ session });
  }

  /** False when the entry was no longer pending. */
  async settle(
    refundId: string,
    status: 'succeeded' | 'failed',
    session: ClientSession,
  ): Promise<boolean> {
    const settled = await this.refunds.updateOne(
      { _id: refundId, status: 'pending' },
      { $set: { status } },
      { session },
    );
    return settled.modifiedCount === 1;
  }

  private async reserveIn(ask: RefundAsk, session: ClientSession): Promise<Reservation> {
    // First the order is written, so another reservation for it waits and then sees this one.
    const order = await this.orders
      .findByIdAndUpdate(ask.orderId, { $inc: { refundRevision: 1 } }, { session })
      .select('refundedMinor')
      .lean<{ refundedMinor?: number }>();
    if (!order) return { kind: 'over_cap' };
    const existing = await this.refunds
      .findOne({ idempotencyKey: ask.idempotencyKey })
      .session(session)
      .lean<Entry>();
    if (existing) {
      const taken = this.answerFor(existing, ask);
      if (taken) return taken;
    }
    if ((await this.committedMinor(ask, order.refundedMinor ?? 0, session)) > ask.paidMinor) {
      return { kind: 'over_cap' };
    }
    if (existing) return this.takeOver(existing, session);
    const { orderId, paymentId, idempotencyKey, amountMinor, reason, actorId } = ask;
    const [created] = await this.refunds.create(
      [{ orderId, paymentId, idempotencyKey, amountMinor, reason, actorId, status: 'pending' }],
      { session },
    );
    return { kind: 'reserved', refundId: String(created._id) };
  }

  /** The answer for a key already in the ledger, or null when this request may take it over. */
  private answerFor(entry: Entry, ask: RefundAsk): Reservation | null {
    const isSame =
      entry.orderId === ask.orderId &&
      entry.paymentId === ask.paymentId &&
      entry.amountMinor === ask.amountMinor;
    if (!isSame) {
      return { kind: 'key_reused' };
    }
    if (entry.status === 'succeeded') {
      return { kind: 'already_succeeded', refundId: String(entry._id) };
    }
    const isHeld = Date.now() - entry.updatedAt.getTime() < ABANDONED_AFTER_MS;
    return entry.status === 'pending' && isHeld ? { kind: 'in_progress' } : null;
  }

  private async takeOver(entry: Entry, session: ClientSession): Promise<Reservation> {
    await this.refunds.updateOne(
      { _id: entry._id },
      { $set: { status: 'pending', updatedAt: new Date() } },
      { session },
    );
    return { kind: 'reserved', refundId: String(entry._id) };
  }

  /**
   * What the order's refunds would add up to with this one: the returned money (recorded on the
   * order, or in the ledger, whichever is larger) plus what is still pending.
   */
  private async committedMinor(ask: RefundAsk, recorded: number, session: ClientSession) {
    const rows = await this.refunds
      .find({
        orderId: ask.orderId,
        status: { $in: ['pending', 'succeeded'] },
        idempotencyKey: { $ne: ask.idempotencyKey },
      })
      .select('amountMinor status')
      .session(session)
      .lean();
    const sum = (status: string) =>
      rows.filter((row) => row.status === status).reduce((all, row) => all + row.amountMinor, 0);
    return Math.max(recorded, sum('succeeded')) + sum('pending') + ask.amountMinor;
  }
}
