import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { DomainError } from './domain-error';

const READ_METHODS = ['GET', 'HEAD', 'OPTIONS'];
const OTHER_SITES = ['cross-site', 'same-site'];

/**
 * Refuses a write another site started (ADR 9). Browsers set `Sec-Fetch-Site` themselves, and the
 * web proxy passes it on, unlike `Origin`. The `SameSite=Lax` cookie stays the main defence.
 */
@Injectable()
export class CrossSiteGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const site = String(request.headers['sec-fetch-site'] ?? '');
    if (!READ_METHODS.includes(request.method) && OTHER_SITES.includes(site)) {
      throw new DomainError(403, 'CROSS_SITE');
    }
    return true;
  }
}
