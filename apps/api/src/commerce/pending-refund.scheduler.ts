/**
 * Confirms refunds the provider never answered for, so their amount does not stay held until
 * someone happens to try another one.
 */
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RefundRepository, ABANDONED_AFTER_MS } from '../admin/refunds/refund.repository';
import { RefundService } from '../admin/refunds/refund.service';
import { OrderStateRepository } from './order-state.repository';

/** As many orders as one run takes on; the rest wait for the next. */
const BATCH = 50;

@Injectable()
export class PendingRefundScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PendingRefundScheduler.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly ledger: RefundRepository,
    private readonly refunds: RefundService,
    private readonly state: OrderStateRepository,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    if (this.config.get<string>('NODE_ENV') === 'test') return;
    this.timer = setInterval(() => void this.settleOnce(), ABANDONED_AFTER_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** Never throws: an order that cannot be settled now is tried again next time. */
  async settleOnce(): Promise<void> {
    const before = new Date(Date.now() - ABANDONED_AFTER_MS);
    for (const orderId of await this.ledger.ordersPendingSince(before, BATCH)) {
      try {
        await this.settle(orderId);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Pending refund of order ${orderId} not settled: ${reason}`);
      }
    }
  }

  private async settle(orderId: string): Promise<void> {
    const claimedAt = await this.state.claimMoney(orderId);
    if (!claimedAt) return;
    try {
      await this.refunds.reconcile(orderId);
    } finally {
      await this.state.releaseCancel(orderId, claimedAt);
    }
  }
}
