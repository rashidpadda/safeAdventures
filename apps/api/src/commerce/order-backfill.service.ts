import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RefundBackfillService } from '../admin/refunds/refund-backfill.service';
import {
  OrderBackfillRepository,
  type ReturnedPayment,
  type UnfilledOrder,
} from './order-backfill.repository';
import { notedRefundMinor, returnedMinorOf } from './historic-refunds';
import { orderFactsOf } from './order-facts';

const BATCH = 500;
function refundedMinorOf(order: UnfilledOrder, payments: ReturnedPayment[]): number {
  const noted = notedRefundMinor(order.notes ?? []);
  return payments.reduce((sum, payment) => sum + returnedMinorOf(payment, noted), 0);
}

/** Gives orders from before the admin screens the fields those screens read. Safe to repeat. */
@Injectable()
export class OrderBackfillService implements OnApplicationBootstrap {
  private readonly logger = new Logger(OrderBackfillService.name);

  constructor(
    private readonly repository: OrderBackfillRepository,
    private readonly config: ConfigService,
    private readonly ledger: RefundBackfillService,
  ) {}

  /** A failure must not stop the site: it is logged and tried again on the next boot. */
  async onApplicationBootstrap(): Promise<void> {
    try {
      const filled = await this.run();
      if (filled > 0) this.logger.log(`Filled ${filled} older orders`);
      // After the orders: both read the same history.
      const entered = await this.ledger.run();
      if (entered > 0) this.logger.log(`Entered ${entered} older refunds in the ledger`);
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
