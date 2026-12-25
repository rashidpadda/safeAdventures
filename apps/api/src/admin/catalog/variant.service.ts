import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { can, mergePrices, type CreateVariantRequest, type Variant } from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { InventoryHorizonService } from '../../commerce/inventory-horizon.service';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { toVariant } from './product.mapper';
import { ageRulesFor, fromPriceOf, variantSlug } from './variant-rules';
import { VariantRepository, type StoredPackage } from './variant.repository';

@Injectable()
export class VariantService {
  private readonly logger = new Logger(VariantService.name);

  constructor(
    private readonly repository: VariantRepository,
    private readonly horizon: InventoryHorizonService,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
    private readonly config: ConfigService,
  ) {}

  async create(
    productId: string,
    request: CreateVariantRequest,
    staff: StaffMember,
  ): Promise<Variant> {
    // A package comes with its prices, so making one takes both permissions.
    if (!can(staff.staffRole, 'pricing.write')) throw new DomainError(403, 'FORBIDDEN');
    const made = await this.transactions.run((session) =>
      this.insert(productId, request, staff, session),
    );
    await this.fill(made);
    return toVariant(made);
  }

  private async insert(
    productId: string,
    { prices, ...fields }: CreateVariantRequest,
    staff: StaffMember,
    session: ClientSession,
  ): Promise<StoredPackage> {
    if (!(await this.repository.claimTour(productId, session))) {
      throw new DomainError(404, 'NOT_FOUND');
    }
    const slug = variantSlug(fields.name.en, await this.repository.slugsOf(productId, session));
    const priceRules = mergePrices([], prices, fields).map((price) => ({ ...price, priority: 0 }));
    const made = await this.repository.insert(
      {
        ...fields,
        productId,
        slug,
        priceRules,
        ageRules: ageRulesFor(fields.allowChild),
        isActive: true,
      },
      session,
    );
    await this.repriceTour(productId, session);
    await this.audit.record(
      {
        actorId: staff.id,
        action: 'product.variant.create',
        entity: 'product',
        entityId: productId,
        details: { variantId: String(made._id), after: { ...fields, prices } },
      },
      session,
    );
    return made;
  }

  private async repriceTour(productId: string, session: ClientSession): Promise<void> {
    const onSale = await this.repository.onSaleOf(productId, session);
    await this.repository.setFromPrice(productId, fromPriceOf(onSale), session);
  }

  /** The change stands either way: a fill that fails is repeated by the daily one. */
  private async fill(variant: StoredPackage): Promise<void> {
    try {
      const days = this.config.getOrThrow<number>('BOOKING_HORIZON_DAYS');
      await this.horizon.fillPackages([variant], new Date(), days);
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : 'Departures were not filled');
    }
  }
}
