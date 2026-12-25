import { Injectable } from '@nestjs/common';
import {
  can,
  type Addon,
  type CreateAddonRequest,
  type UpdateAddonRequest,
} from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { AddonRepository, type StoredAddon } from './addon.repository';
import { toAddon } from './product.mapper';
import { variantSlug } from './variant-rules';
import { VariantRepository } from './variant.repository';

@Injectable()
export class AddonService {
  constructor(
    private readonly repository: AddonRepository,
    private readonly tours: VariantRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  async create(productId: string, request: CreateAddonRequest, staff: StaffMember): Promise<Addon> {
    // A new extra has a price.
    this.mayPrice(staff);
    const made = await this.transactions.run(async (session) => {
      await this.claim(productId, session);
      const taken = await this.repository.slugsOf(productId, session);
      const slug = variantSlug(request.name.en, taken);
      const fields = { ...request, productId, slug, isActive: true };
      const addon = await this.repository.insert(fields, session);
      await this.record(staff, 'product.addon.create', productId, addon, request, session);
      return addon;
    });
    return toAddon(made);
  }

  async update(
    productId: string,
    addonId: string,
    change: UpdateAddonRequest,
    staff: StaffMember,
  ): Promise<Addon> {
    if (change.priceMinor !== undefined) this.mayPrice(staff);
    const saved = await this.transactions.run(async (session) => {
      await this.claim(productId, session);
      const addon = await this.repository.update(productId, addonId, change, session);
      if (!addon) throw new DomainError(404, 'NOT_FOUND');
      await this.record(staff, 'product.addon.update', productId, addon, change, session);
      return addon;
    });
    return toAddon(saved);
  }

  private mayPrice(staff: StaffMember): void {
    if (!can(staff.staffRole, 'pricing.write')) throw new DomainError(403, 'FORBIDDEN');
  }

  private async claim(productId: string, session: ClientSession): Promise<void> {
    if (!(await this.tours.claimTour(productId, session))) {
      throw new DomainError(404, 'NOT_FOUND');
    }
  }

  private record(
    staff: StaffMember,
    action: string,
    productId: string,
    addon: StoredAddon,
    after: object,
    session: ClientSession,
  ) {
    return this.audit.record(
      {
        actorId: staff.id,
        action,
        entity: 'product',
        entityId: productId,
        details: { addonId: String(addon._id), after },
      },
      session,
    );
  }
}
