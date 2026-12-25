import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { can, STAFF_ROLES, type Permission, type StaffRole } from '@safeadventures/shared';
import type { Request } from 'express';
import { readUser, type AuthUser } from '../../auth/auth.guard';
import { StaffRepository } from './staff.repository';

export const PERMISSION_KEY = 'permission';
/** For the few routes every staff member needs, whatever the role. */
export const ANY_STAFF = 'any-staff';

export interface StaffMember {
  id: string;
  email: string;
  name: string;
  staffRole: StaffRole;
}

export type StaffRequest = Request & { staff: StaffMember; user: AuthUser };

/**
 * Who may use an admin route. The account is read on every request, so switching someone off or
 * changing their role takes effect at once: the token's own role is never used.
 */
@Injectable()
export class StaffGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly reflector: Reflector,
    private readonly accounts: StaffRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<StaffRequest>();
    const member = await this.memberOf(request);
    const needed = this.reflector.getAllAndOverride<Permission | typeof ANY_STAFF | undefined>(
      PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );
    // Deny by default: a route that names nothing is open to no one.
    const isAllowed =
      needed === ANY_STAFF || (needed !== undefined && can(member.staffRole, needed));
    if (!isAllowed) throw new ForbiddenException();
    request.staff = member;
    request.user = { sub: member.id, email: member.email, role: 'admin' };
    return true;
  }

  private async memberOf(request: Request): Promise<StaffMember> {
    const secret = this.config.get<string>('JWT_ACCESS_SECRET') ?? '';
    const session = readUser(request, this.jwt, secret);
    if (!session) throw new UnauthorizedException();
    const account = await this.accounts.findAccount(session.sub);
    if (!account || account.isActive === false) throw new UnauthorizedException();
    if (account.role !== 'admin') throw new ForbiddenException();
    const { email, name } = account;
    // Admins from before staff roles are owners (OQ1). A role nobody defined is no role at all.
    const stored: string = account.staffRole ?? 'owner';
    const staffRole = STAFF_ROLES.find((role) => role === stored);
    if (!staffRole) throw new ForbiddenException();
    return { id: session.sub, email, name, staffRole };
  }
}
