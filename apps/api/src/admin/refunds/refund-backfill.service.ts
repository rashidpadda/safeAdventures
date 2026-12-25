import { Injectable } from '@nestjs/common';
import {
  notedRefundDate,
  notedRefundMinor,
  returnedMinorOf,
} from '../../commerce/historic-refunds';
import { RefundBackfillRepository, type RefundedPayment } from './refund-backfill.repository';

const BATCH = 500;

/** Puts refunds made before the ledger into it, so figures and caps can rely on it alone. */
@Injectable()
export class RefundBackfillService {
  constructor(private readonly repository: RefundBackfillRepository) {}

  async run(): Promise<number> {
    let added = 0;
    let batch = await this.repository.refundedPayments(BATCH);
    while (batch.length > 0) {
      added += await this.record(batch);
      batch = await this.repository.refundedPayments(BATCH, batch[batch.length - 1]._id);
    }
    return added;
  }

  private async record(batch: RefundedPayment[]): Promise<number> {
    const recorded = await this.repository.recordedPayments(batch.map((row) => String(row._id)));
    const unrecorded = batch.filter((row) => !recorded.has(String(row._id)));
    const notes = await this.repository.notesOf(unrecorded.map((row) => row.orderId));
    const entries = unrecorded.map((payment) => {
      const written = notes.get(payment.orderId) ?? [];
      return {
        orderId: payment.orderId,
        paymentId: String(payment._id),
        amountMinor: returnedMinorOf(payment, notedRefundMinor(written)),
        refundedAt: notedRefundDate(written) ?? payment.updatedAt,
      };
    });
    return this.repository.insertMissing(entries.filter((entry) => entry.amountMinor > 0));
  }
}
