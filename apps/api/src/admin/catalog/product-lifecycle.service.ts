/** Copying and deleting a whole tour. */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Product } from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { InventoryHorizonService } from '../../commerce/inventory-horizon.service';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { copiedProduct, copiedVariant, copySlug, freshRow } from './product-copy';
import { toProduct } from './product.mapper';
import { ProductRepository, type StoredTour } from './product.repository';

@Injectable()
export class ProductLifecycleService {
  private readonly logger = new Logger(ProductLifecycleService.name);

  constructor(
    private readonly repository: ProductRepository,
    private readonly horizon: InventoryHorizonService,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
    private readonly config: ConfigService,
  ) {}

  /** A hidden copy placed after its source, with departures of its own. */
  async duplicate(productId: string, staff: StaffMember): Promise<Product> {
    const source = await this.repository.find(productId);
    if (!source) throw new DomainError(404, 'NOT_FOUND');
    const made = await this.transactions.run((session) => this.copy(source, staff, session));
    await this.fill(made.variants);
    const tour = await this.repository.find(made.productId);
    if (!tour) throw new DomainError(404, 'NOT_FOUND');
    return toProduct(tour);
  }

  async remove(productId: string, staff: StaffMember): Promise<{ ok: boolean }> {
    await this.transactions.run(async (session) => {
      if (!(await this.repository.remove(productId, session))) {
        throw new DomainError(404, 'NOT_FOUND');
      }
      await this.record(staff, 'product.delete', productId, {}, session);
    });
    return { ok: true };
  }

  private async copy(source: StoredTour, staff: StaffMember, session: ClientSession) {
    const slug = await this.freeSlug(source.product.slug, session);
    const productId = await this.repository.insert(copiedProduct(source.product, slug), session);
    const at = new Date();
    const variants = await this.repository.insertOptions(
      source.variants.map((variant) => copiedVariant(variant, productId, at)),
      source.addons.map((addon) => ({ ...freshRow(addon), productId })),
      session,
    );
    const from = String(source.product._id);
    await this.record(staff, 'product.duplicate', productId, { from }, session);
    return { productId, variants };
  }

  private async freeSlug(base: string, session: ClientSession): Promise<string> {
    for (let attempt = 1; ; attempt += 1) {
      const slug = copySlug(base, attempt);
      if (!(await this.repository.isSlugTaken(slug, session))) return slug;
    }
  }

  /** The copy is made either way: a fill that fails is repeated by the daily one. */
  private async fill(variants: StoredTour['variants']): Promise<void> {
    try {
      const days = this.config.getOrThrow<number>('BOOKING_HORIZON_DAYS');
      await this.horizon.fillPackages(variants, new Date(), days);
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : 'Departures were not filled');
    }
  }

  private record(
    staff: StaffMember,
    action: string,
    entityId: string,
    details: Record<string, unknown>,
    session: ClientSession,
  ) {
    return this.audit.record(
      { actorId: staff.id, action, entity: 'product', entityId, details },
      session,
    );
  }
}
