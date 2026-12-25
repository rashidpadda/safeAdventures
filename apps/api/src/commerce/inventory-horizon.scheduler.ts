import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env';
import { InventoryHorizonService } from './inventory-horizon.service';

/** How soon after midnight a long-running instance notices the new day. */
const CHECK_EVERY_MS = 60 * 60 * 1000;

/**
 * Fills the horizon on a timer. Never during boot: it would run alongside the seed, find too few
 * tours and still record the day as filled. A cold instance is covered by the request paths, which
 * ask for a current horizon before they read a slot.
 */
@Injectable()
export class InventoryHorizonScheduler implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(InventoryHorizonScheduler.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly horizon: InventoryHorizonService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.run(), CHECK_EVERY_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  private async run(): Promise<void> {
    try {
      const horizonDays = this.config.get('BOOKING_HORIZON_DAYS', { infer: true });
      await this.horizon.ensureCurrent(new Date(), horizonDays);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(`Inventory horizon fill failed: ${reason}`);
    }
  }
}
