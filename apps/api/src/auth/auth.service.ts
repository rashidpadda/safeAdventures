import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import type { Response } from 'express';
import { ClientSession, Model } from 'mongoose';
import { MailService } from '../notifications/mail.service';
import { User } from '../schemas';
import { RegisterDto, ResetDto, TravellerDto, UpdateMeDto } from './dto';
import { AuthUser } from './auth.guard';
import { isDuplicateKey } from '../admin/platform/api-exception.filter';
import { DomainError } from '../admin/platform/domain-error';
import { tokenHash } from '../common/token-hash';
import type { StaffRole } from '@safeadventures/shared';
import { AuditWriter } from '../admin/platform/audit.writer';
import { StaffRepository } from '../admin/platform/staff.repository';
import { TransactionRunner } from '../admin/platform/transaction-runner';
import { customerKey } from '../commerce/customer-key';
import { BookingService } from '../commerce/booking.service';

function assertPassword(password: string) {
  if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password))
    throw new BadRequestException('PASSWORD_WEAK');
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
    private readonly booking: BookingService,
    private readonly accounts: StaffRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  async register(dto: RegisterDto, res: Response, guestToken?: string) {
    assertPassword(dto.password);
    const email = dto.email.toLowerCase();
    const existing = await this.users.findOne({ email }).lean();
    if (existing) throw new ConflictException('EMAIL_IN_USE');
    const user = await this.createCustomer(email, dto);
    await this.issue(user.id, user.role, user.email, res);
    await this.booking.mergeGuestCart(user.id, guestToken);
    return this.profile(user);
  }

  /** Another register of the same email can land between the check above and this insert. */
  private async createCustomer(email: string, dto: RegisterDto) {
    const passwordHash = await bcrypt.hash(dto.password, 10);
    try {
      return await this.users.create({
        email,
        name: dto.name,
        passwordHash,
        role: 'customer',
        customerKey: customerKey(email, this.config.getOrThrow<string>('CUSTOMER_ID_SECRET')),
        emailVerifiedAt: this.config.get<string>('NODE_ENV') === 'production' ? null : new Date(),
      });
    } catch (error) {
      if (isDuplicateKey(error)) throw new ConflictException('EMAIL_IN_USE');
      throw error;
    }
  }

  async login(email: string, password: string, res: Response, guestToken?: string) {
    const user = await this.users.findOne({ email: email.toLowerCase() });
    if (
      !user ||
      user.passwordHash === 'deleted' ||
      !(await bcrypt.compare(password, user.passwordHash)) ||
      user.isActive === false
    ) {
      throw new UnauthorizedException('INVALID_LOGIN');
    }
    await this.issue(user.id, user.role, user.email, res);
    await this.booking.mergeGuestCart(user.id, guestToken);
    return this.profile(user);
  }

  async refresh(token: string | undefined, res: Response) {
    if (!token) throw new UnauthorizedException();
    let payload: AuthUser;
    try {
      payload = this.jwt.verify<AuthUser>(token, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException();
    }
    const user = await this.users.findById(payload.sub);
    if (!user || user.isActive === false || user.refreshTokenHash !== tokenHash(token))
      throw new UnauthorizedException();
    await this.issue(user.id, user.role, user.email, res);
    return { ok: true };
  }

  async logout(userId: string | undefined, res: Response) {
    if (userId) await this.users.updateOne({ _id: userId }, { $set: { refreshTokenHash: null } });
    this.clear(res);
    return { ok: true };
  }

  async forgot(email: string) {
    const user = await this.users.findOne({ email: email.toLowerCase() });
    if (user && user.passwordHash !== 'deleted') {
      const token = randomBytes(24).toString('hex');
      user.resetTokenHash = tokenHash(token);
      user.resetTokenExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();
      const link = `${this.config.get<string>('WEB_ORIGIN')}/en/reset?token=${token}`;
      if (this.config.get<string>('NODE_ENV') !== 'production')
        this.logger.log(`Password reset link: ${link}`);
      await this.mail.sendBooking({
        to: user.email,
        name: user.name,
        reference: 'Password reset',
        total: 'This link expires in one hour.',
        lines: [link],
        heading: 'Reset your password',
        preview: 'Reset your safeAdventures password',
      });
    }
    return { ok: true };
  }

  async reset(dto: ResetDto) {
    assertPassword(dto.password);
    const user = await this.users.findOne({
      resetTokenHash: tokenHash(dto.token),
      resetTokenExpiresAt: { $gt: new Date() },
    });
    if (!user) throw new BadRequestException('RESET_INVALID');
    user.passwordHash = await bcrypt.hash(dto.password, 10);
    user.resetTokenHash = null;
    user.resetTokenExpiresAt = null;
    user.refreshTokenHash = null;
    await user.save();
    return { ok: true };
  }

  async me(userId: string) {
    const user = await this.users.findById(userId);
    // A switched-off account is signed out at once. A 200 here would tell the web its session is
    // fine while the admin refuses it, and it would go back and forth.
    if (!user || user.isActive === false) throw new UnauthorizedException();
    return this.profile(user);
  }

  async update(userId: string, dto: UpdateMeDto) {
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedException();
    if (dto.name) user.name = dto.name;
    if (dto.phone !== undefined) user.phone = dto.phone;
    if (dto.locale) user.locale = dto.locale;
    if (dto.currency) user.currency = dto.currency;
    await user.save();
    return this.profile(user);
  }

  async addTraveller(userId: string, dto: TravellerDto) {
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedException();
    user.savedTravellers.push({ id: randomBytes(8).toString('hex'), ...dto });
    user.markModified('savedTravellers');
    await user.save();
    return this.profile(user);
  }

  async removeTraveller(userId: string, travellerId: string) {
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedException();
    user.savedTravellers = user.savedTravellers.filter((traveller) => traveller.id !== travellerId);
    user.markModified('savedTravellers');
    await user.save();
    return this.profile(user);
  }

  async mergeWishlist(userId: string, slugs: string[]) {
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedException();
    user.wishlist = [...new Set([...user.wishlist, ...slugs])].slice(0, 100);
    await user.save();
    return { slugs: user.wishlist };
  }

  /** Removes one saved safari. Removing one that is not saved changes nothing, so it is safe to repeat. */
  async removeWishlist(userId: string, slug: string) {
    await this.users.updateOne({ _id: userId }, { $pull: { wishlist: slug } });
  }

  /** Anonymises the account. A staff member also gives up the role, unless the last owner. */
  async deleteMe(userId: string, res: Response) {
    await this.accounts.ensureTeamLock();
    await this.transactions.run(async (session) => {
      const account = await this.users
        .findById(userId)
        .select('role staffRole')
        .session(session)
        .lean();
      const isStaff = account?.role === 'admin';
      if (isStaff) await this.leaveTeam(userId, account.staffRole ?? 'owner', session);
      await this.users.updateOne(
        { _id: userId },
        {
          $set: {
            email: `deleted-${userId}@deleted.safeadventures.test`,
            name: 'Deleted guest',
            phone: '',
            passwordHash: 'deleted',
            savedTravellers: [],
            wishlist: [],
            refreshTokenHash: null,
            // A reset link already mailed must not bring the account back.
            resetTokenHash: null,
            resetTokenExpiresAt: null,
            ...(isStaff && { role: 'customer', isActive: false }),
          },
          ...(isStaff && { $unset: { staffRole: 1 } }),
        },
        { session },
      );
    });
    this.clear(res);
    return { ok: true };
  }

  private async leaveTeam(userId: string, staffRole: StaffRole, session: ClientSession) {
    await this.accounts.lockTeam(session);
    if (await this.accounts.isOnlyActiveOwner(userId, session)) {
      throw new DomainError(409, 'LAST_OWNER');
    }
    await this.audit.record(
      {
        actorId: userId,
        action: 'team.delete',
        entity: 'user',
        entityId: userId,
        details: { staffRole },
      },
      session,
    );
  }

  private async issue(sub: string, role: string, email: string, res: Response) {
    const access = this.jwt.sign(
      { sub, role, email },
      {
        secret: this.config.get<string>('JWT_ACCESS_SECRET'),
        expiresIn: '15m',
      },
    );
    const refresh = this.jwt.sign(
      { sub, role, email },
      {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: '30d',
      },
    );
    await this.users.updateOne({ _id: sub }, { $set: { refreshTokenHash: tokenHash(refresh) } });
    const secure = this.config.get<string>('NODE_ENV') === 'production';
    const base = { httpOnly: true, sameSite: 'lax' as const, secure, path: '/' };
    res.cookie('sa_access', access, { ...base, maxAge: 15 * 60 * 1000 });
    res.cookie('sa_refresh', refresh, { ...base, maxAge: 30 * 24 * 60 * 60 * 1000 });
  }

  private clear(res: Response) {
    res.clearCookie('sa_access', { path: '/' });
    res.clearCookie('sa_refresh', { path: '/' });
  }

  private profile(user: User & { id?: string; _id?: unknown }) {
    return {
      id: user.id ?? String(user._id),
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
      locale: user.locale,
      currency: user.currency,
      savedTravellers: user.savedTravellers,
      wishlist: user.wishlist,
      emailVerified: Boolean(user.emailVerifiedAt),
      // Set by the schema's timestamps: the web shows "Member since" from it.
      createdAt: (user as { createdAt?: Date }).createdAt?.toISOString() ?? null,
    };
  }
}
