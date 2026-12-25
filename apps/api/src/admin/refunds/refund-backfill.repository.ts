import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import type { StoredNote } from '../../commerce/historic-refunds';
import { Order, Payment, Refund } from '../../schemas';

export interface RefundedPayment {
  _id: Types.ObjectId;
  orderId: string;
  status: string;
  amountMinor: number;
  updatedAt: Date;
}

export interface HistoricEntry {
  orderId: string;
  paymentId: string;
  amountMinor: number;
  refundedAt: Date;
}

@Injectable()
export class RefundBackfillRepository {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
    @InjectModel(Refund.name) private readonly refunds: Model<Refund>,
  ) {}

  /** The next payments that gave money back, after `lastId`. */
  refundedPayments(limit: number, lastId?: Types.ObjectId): Promise<RefundedPayment[]> {
    return this.payments
      .find({
        status: { $in: ['refunded', 'partially_refunded'] },
        ...(lastId && { _id: { $gt: lastId } }),
      })
      .sort({ _id: 1 })
      .limit(limit)
      .select('orderId status amountMinor updatedAt')
      .lean<RefundedPayment[]>();
  }

  /** Which of these payments the ledger already has an entry for. */
  async recordedPayments(paymentIds: string[]): Promise<Set<string>> {
    const rows = await this.refunds
      .find({ paymentId: { $in: paymentIds } })
      .select('paymentId')
      .lean();
    return new Set(rows.map((row) => row.paymentId));
  }

  async notesOf(orderIds: string[]): Promise<Map<string, StoredNote[]>> {
    const rows = await this.orders
      .find({ _id: { $in: orderIds } })
      .select('notes')
      .lean();
    return new Map(rows.map((row) => [String(row._id), row.notes ?? []]));
  }

  /** Inserts what is missing, dated as the refund was. The key makes a second run add nothing. */
  async insertMissing(entries: HistoricEntry[]): Promise<number> {
    if (entries.length === 0) return 0;
    const result = await this.refunds.bulkWrite(
      entries.map(({ orderId, paymentId, amountMinor, refundedAt }) => ({
        updateOne: {
          filter: { idempotencyKey: `backfill:${paymentId}` },
          update: {
            $setOnInsert: {
              orderId,
              paymentId,
              amountMinor,
              status: 'succeeded',
              reason: 'Refunded before the ledger',
              actorId: 'system',
              createdAt: refundedAt,
              updatedAt: refundedAt,
            },
          },
          upsert: true,
          timestamps: false,
        },
      })),
      { ordered: false },
    );
    return result.upsertedCount;
  }
}
