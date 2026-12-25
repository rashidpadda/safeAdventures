import { ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  type ThrottlerModuleOptions,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import { createHash, timingSafeEqual } from 'crypto';
import type { Request } from 'express';
import type { IncomingHttpHeaders } from 'http';
import { isIP } from 'net';
import { readUser } from '../auth/auth.guard';

const ADMIN_PATH = /^\/v1\/admin\/|^\/admin\//i;

/** Compares digests, so the time taken says nothing about the secret or its length. */
function isSameSecret(given: string, expected: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

/** Whether the request carries the secret only the web server holds. */
function isFromWeb(headers: IncomingHttpHeaders, secret: string): boolean {
  const given = headers['x-proxy-secret'];
  return secret !== '' && typeof given === 'string' && isSameSecret(given, secret);
}

/** A page being rendered by the web server. Reads only: a write is always counted. */
function isServerRender(method: string, headers: IncomingHttpHeaders, secret: string): boolean {
  return method === 'GET' && headers['x-server-render'] === '1' && isFromWeb(headers, secret);
}

/** The address the web proxy says it is acting for, or null when it cannot be believed. */
export function namedVisitor(headers: IncomingHttpHeaders, secret: string): string | null {
  const clientIp = headers['x-client-ip'];
  if (!isFromWeb(headers, secret)) return null;
  return typeof clientIp === 'string' && isIP(clientIp) !== 0 ? clientIp : null;
}

/**
 * All traffic reaches the API from the web proxy, so limits count the visitor the proxy names.
 * Anyone else, and a proxy without the shared secret, is counted by their own address. A signed-in
 * admin request is counted by the account instead (ADR 10).
 */
@Injectable()
export class VisitorThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storage: ThrottlerStorage,
    reflector: Reflector,
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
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

  /** Server renders serve every visitor, so they are not counted as any one of them. */
  protected override async shouldSkip(context: ExecutionContext): Promise<boolean> {
    const { req } = this.getRequestResponse(context);
    return isServerRender(req.method, req.headers, this.secret());
  }

  protected override getTracker(req: Record<string, any>): Promise<string> {
    const staffId = this.signedInAdmin(req as Request);
    if (staffId) return Promise.resolve(`staff:${staffId}`);
    const visitor = namedVisitor(req.headers, this.secret());
    // The parent groups IPv6 addresses by network, for a named visitor as for any other.
    return super.getTracker(visitor ? { ip: visitor } : req);
  }

  /** The account of an admin request with a valid token. Whether it may act is the staff guard's. */
  private signedInAdmin(request: Request): string | null {
    if (!ADMIN_PATH.test(request.originalUrl ?? '')) return null;
    const secret = this.config.get<string>('JWT_ACCESS_SECRET') ?? '';
    const user = readUser(request, this.jwt, secret);
    // Anyone can register customers; only staff accounts get an allowance of their own.
    return user?.role === 'admin' ? user.sub : null;
  }

  private secret(): string {
    return this.config.get<string>('PROXY_SHARED_SECRET') ?? '';
  }
}
