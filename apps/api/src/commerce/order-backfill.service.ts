import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  OrderBackfillRepository,
  type ReturnedPayment,
  type UnfilledOrder,
} from './order-backfill.repository';
import { orderFactsOf } from './order-facts';

const BATCH = 500;
/** The note a cancel writes. */
const REFUND_NOTE = /^Refund (\d+)$/;

/**
 * What an old order gave back (P5): a refunded payment counts in full. A part refund is only in the
 * cancel's note; staff notes are signed with an email, so theirs are not read.
 */
function refundedMinorOf(order: UnfilledOrder, payments: ReturnedPayment[]): number {
  const noted = (order.notes ?? [])
    .filter((note) => !note.author.includes('@'))
    .reduce((sum, note) => sum + Number(REFUND_NOTE.exec(note.text)?.[1] ?? 0), 0);
  return payments.reduce(
    (sum, { status, amountMinor }) =>
      sum + (status === 'refunded' ? amountMinor : Math.min(noted, amountMinor)),
    0,
  );
}

/** Gives orders from before the admin screens the fields those screens read. Safe to repeat. */
@Injectable()
export class OrderBackfillService implements OnApplicationBootstrap {
  private readonly logger = new Logger(OrderBackfillService.name);

  constructor(
    private readonly repository: OrderBackfillRepository,
    private readonly config: ConfigService,
  ) {}

  /** A failure must not stop the site: it is logged and tried again on the next boot. */
  async onApplicationBootstrap(): Promise<void> {
    try {
      const filled = await this.run();
      if (filled > 0) this.logger.log(`Filled ${filled} older orders`);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(`Order backfill failed: ${reason}`);
    }
  }

  async run(): Promise<number> {
    const secret = this.config.getOrThrow<string>('CUSTOMER_ID_SECRET');
    let filled = 0;
    let batch = await this.repository.unfilled(BATCH);
    while (batch.length > 0) {
      filled += await this.fillBatch(batch, secret);
      batch = await this.repository.unfilled(BATCH, batch[batch.length - 1]._id);
    }
    return filled;
  }

  private async fillBatch(batch: UnfilledOrder[], secret: string): Promise<number> {
    const payments = await this.repository.returnedPayments(
      batch.map((order) => String(order._id)),
    );
    const backfills = batch
      .filter((order) => order.items.length > 0)
      .map((order) => ({
        orderId: order._id,
        facts: orderFactsOf(order.items, order.email, secret),
        refundedMinor: refundedMinorOf(
          order,
          payments.filter((payment) => payment.orderId === String(order._id)),
        ),
      }));
    return this.repository.fill(backfills);
  }
}
