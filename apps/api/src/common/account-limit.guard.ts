import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { createHash } from 'crypto';
import type { Request, Response } from 'express';
import { VisitorThrottlerGuard } from './visitor-throttler.guard';

const MINUTE_MS = 60_000;
export const ACCOUNT_LIMIT_KEY = 'account-limit';

/** Read before validation, so anything may be here. Hashed to bound what is kept in memory. */
function accountOf(body: unknown): string {
  const { email } = (body ?? {}) as { email?: unknown };
  const typed = typeof email === 'string' ? email.trim().toLowerCase() : '';
  return createHash('sha256').update(typed).digest('hex');
}

/**
 * A strict limit for each visitor and submitted email together. Keyed on both, a proxy that names
 * no visitor cannot turn one person's guesses into everyone being locked out. The ordinary
 * per-visitor limit still applies, through the global guard.
 */
@Injectable()
export class AccountLimitGuard extends VisitorThrottlerGuard {
  /** The global guard has already set up and warned; this one needs only the storage. */
  override async onModuleInit(): Promise<void> {}

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const limit = this.reflector.get<() => number>(ACCOUNT_LIMIT_KEY, context.getHandler());
    const request = context.switchToHttp().getRequest<Request>();
    const visitor = await this.getTracker(request);
    const key = `account:${context.getHandler().name}:${visitor}:${accountOf(request.body)}`;
    const count = await this.storageService.increment(
      key,
      MINUTE_MS,
      limit(),
      MINUTE_MS,
      'account',
    );
    if (!count.isBlocked) return true;
    context
      .switchToHttp()
      .getResponse<Response>()
      .header('Retry-After', `${count.timeToBlockExpire}`);
    throw new ThrottlerException();
  }
}
