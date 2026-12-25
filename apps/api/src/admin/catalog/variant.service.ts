import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  can,
  gulfDate,
  mergePrices,
  type CreateVariantRequest,
  type UpdateVariantRequest,
  type Variant,
} from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { InventoryHorizonService } from '../../commerce/inventory-horizon.service';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { toVariant } from './product.mapper';
import { VariantStockRepository } from './variant-stock.repository';
import { ageRulesFor, changedPackage, fromPriceOf, variantSlug } from './variant-rules';
import { VariantRepository, type StoredPackage } from './variant.repository';

@Injectable()
export class VariantService {
  private readonly logger = new Logger(VariantService.name);

  constructor(
    private readonly repository: VariantRepository,
    private readonly stock: VariantStockRepository,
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

  /** Changes a package on the version it was read at, with its coming departures. */
  async update(
    productId: string,
    variantId: string,
    request: UpdateVariantRequest,
    staff: StaffMember,
  ): Promise<Variant> {
    if (request.prices && !can(staff.staffRole, 'pricing.write')) {
      throw new DomainError(403, 'FORBIDDEN');
    }
    const saved = await this.transactions.run((session) =>
      this.apply(productId, variantId, request, staff, session),
    );
    await this.fill(saved);
    return toVariant(saved);
  }

  private async apply(
    productId: string,
    variantId: string,
    { updatedAt, ...change }: UpdateVariantRequest,
    staff: StaffMember,
    session: ClientSession,
  ): Promise<StoredPackage> {
    const isThere = await this.repository.claimTour(productId, session);
    const stored = isThere && (await this.repository.find(productId, variantId, session));
    if (!stored) throw new DomainError(404, 'NOT_FOUND');
    if (stored.updatedAt.getTime() !== Date.parse(updatedAt)) {
      throw new DomainError(409, 'VERSION_CONFLICT');
    }
    const next = changedPackage(stored, change);
    await this.syncStock(stored, next, session);
    const wasPriced = (await this.fromPriceOfTour(productId, session)) > 0;
    const saved = await this.repository.update(variantId, next, session);
    const fromPriceMinor = await this.repriceTour(productId, session);
    // Throwing rolls the whole change back.
    if (wasPriced && fromPriceMinor === 0) {
      if (await this.repository.isPublished(productId, session)) {
        throw new DomainError(409, 'NO_PRICED_PACKAGE');
      }
    }
    await this.audit.record(
      {
        actorId: staff.id,
        action: 'product.variant.update',
        entity: 'product',
        entityId: productId,
        details: { variantId, after: change },
      },
      session,
    );
    return saved;
  }

  private async syncStock(
    stored: StoredPackage,
    next: { slots: string[]; capacity: number; cutoffMinutes: number },
    session: ClientSession,
  ): Promise<void> {
    const variantId = String(stored._id);
    const today = gulfDate(new Date());
    const capacities = { previous: stored.capacity, capacity: next.capacity };
    if (await this.stock.isBelowTaken(variantId, today, capacities, session)) {
      throw new DomainError(409, 'BELOW_TAKEN');
    }
    await this.stock.apply(variantId, today, { before: stored, after: next }, session);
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

  private async fromPriceOfTour(productId: string, session: ClientSession): Promise<number> {
    return fromPriceOf(await this.repository.onSaleOf(productId, session));
  }

  private async repriceTour(productId: string, session: ClientSession): Promise<number> {
    const fromPriceMinor = await this.fromPriceOfTour(productId, session);
    await this.repository.setFromPrice(productId, fromPriceMinor, session);
    return fromPriceMinor;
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
