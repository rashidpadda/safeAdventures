import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { customerKey } from '../../commerce/customer-key';
import { AccountKeysRepository } from './account-keys.repository';

const BATCH = 500;

/** Gives accounts from before the customers screen the key their bookings carry. Safe to repeat. */
@Injectable()
export class AccountKeysService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AccountKeysService.name);

  constructor(
    private readonly accounts: AccountKeysRepository,
    private readonly config: ConfigService,
  ) {}

  /** A failure must not stop the site: it is logged and tried again on the next boot. */
  async onApplicationBootstrap(): Promise<void> {
    try {
      await this.run();
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(`Account key backfill failed: ${reason}`);
    }
  }

  async run(): Promise<number> {
    const secret = this.config.getOrThrow<string>('CUSTOMER_ID_SECRET');
    let filled = 0;
    for (;;) {
      const batch = await this.accounts.unkeyed(BATCH);
      if (batch.length === 0) return filled;
      filled += await this.accounts.setKeys(
        batch.map(({ _id, email }) => ({ id: _id, customerKey: customerKey(email, secret) })),
      );
    }
  }
}
