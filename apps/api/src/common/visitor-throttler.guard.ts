import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  type ThrottlerModuleOptions,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import { createHash, timingSafeEqual } from 'crypto';
import type { IncomingHttpHeaders } from 'http';
import { isIP } from 'net';

/** Compares digests, so the time taken says nothing about the secret or its length. */
function isSameSecret(given: string, expected: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

/** The address the web proxy says it is acting for, or null when it cannot be believed. */
export function namedVisitor(headers: IncomingHttpHeaders, secret: string): string | null {
  const clientIp = headers['x-client-ip'];
  const given = headers['x-proxy-secret'];
  if (!secret || typeof given !== 'string' || !isSameSecret(given, secret)) return null;
  return typeof clientIp === 'string' && isIP(clientIp) !== 0 ? clientIp : null;
}

/**
 * All traffic reaches the API from the web proxy, so limits count the visitor the proxy names.
 * Anyone else, and a proxy without the shared secret, is counted by their own address.
 */
@Injectable()
export class VisitorThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storage: ThrottlerStorage,
    reflector: Reflector,
    private readonly config: ConfigService,
  ) {
    super(options, storage, reflector);
  }

  override async onModuleInit(): Promise<void> {
    await super.onModuleInit();
    if (this.config.get('NODE_ENV') === 'production' && !this.secret()) {
      new Logger(VisitorThrottlerGuard.name).warn(
        'PROXY_SHARED_SECRET is not set: all visitors behind the web proxy share one rate limit',
      );
    }
  }

  protected override getTracker(req: Record<string, any>): Promise<string> {
    const visitor = namedVisitor(req.headers, this.secret());
    // The parent groups IPv6 addresses by network, for a named visitor as for any other.
    return super.getTracker(visitor ? { ip: visitor } : req);
  }

  private secret(): string {
    return this.config.get<string>('PROXY_SHARED_SECRET') ?? '';
  }
}
