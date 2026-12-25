import { Injectable } from '@nestjs/common';
import type { CreateProductRequest, Product, UpdateProductRequest } from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { isDuplicateKey } from '../platform/api-exception.filter';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { previousOf, writeOf, type Change } from './product-changes';
import { toProduct } from './product.mapper';
import { ProductRepository } from './product.repository';

@Injectable()
export class ProductService {
  constructor(
    private readonly repository: ProductRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  async list(): Promise<Product[]> {
    return (await this.repository.list()).map(toProduct);
  }

  async get(productId: string): Promise<Product> {
    const tour = await this.repository.find(productId);
    if (!tour) throw new DomainError(404, 'NOT_FOUND');
    return toProduct(tour);
  }

  /** A new tour is hidden and last; packages give it a price later. */
  async create(request: CreateProductRequest, staff: StaffMember): Promise<Product> {
    try {
      const productId = await this.transactions.run(async (session) => {
        const id = await this.insert(request, session);
        await this.audit.record(
          {
            actorId: staff.id,
            action: 'product.create',
            entity: 'product',
            entityId: id,
            details: { slug: request.slug },
          },
          session,
        );
        return id;
      });
      return await this.get(productId);
    } catch (error) {
      // The same web address arrived twice at once.
      if (isDuplicateKey(error)) throw new DomainError(409, 'SLUG_TAKEN');
      throw error;
    }
  }

  /** Only what was sent changes, and only on the version it was made on. */
  async update(
    productId: string,
    { updatedAt, ...change }: UpdateProductRequest,
    staff: StaffMember,
  ): Promise<Product> {
    try {
      await this.transactions.run((session) =>
        this.apply(productId, new Date(updatedAt), change, staff, session),
      );
    } catch (error) {
      if (isDuplicateKey(error)) throw new DomainError(409, 'SLUG_TAKEN');
      throw error;
    }
    return this.get(productId);
  }

  private async apply(
    productId: string,
    version: Date,
    change: Change,
    staff: StaffMember,
    session: ClientSession,
  ): Promise<void> {
    const stored = await this.repository.current(productId, session);
    if (!stored) throw new DomainError(404, 'NOT_FOUND');
    if (change.slug && change.slug !== stored.slug) {
      if (await this.repository.isSlugTaken(change.slug, session)) {
        throw new DomainError(409, 'SLUG_TAKEN');
      }
    }
    const isPublishing = change.status === 'published' && stored.status !== 'published';
    // Package changes move the tour's version, so this holds until the write below.
    if (isPublishing && !(stored.fromPriceMinor > 0)) {
      throw new DomainError(409, 'NO_PRICED_PACKAGE');
    }
    const ids = await this.changedReferences(change, session);
    const group = await this.repository.categoryGroup(ids.categoryId ?? stored.categoryId, session);
    const write = writeOf(change, stored, { ...ids, group });
    if (!(await this.repository.update(productId, version, write, session))) {
      throw new DomainError(409, 'VERSION_CONFLICT');
    }
    await this.audit.record(
      {
        actorId: staff.id,
        action: 'product.update',
        entity: 'product',
        entityId: productId,
        details: { before: previousOf(change, stored), after: change },
      },
      session,
    );
  }

  /** The ids behind a changed service or city; an unknown one is refused. */
  private async changedReferences(
    { categorySlug, citySlug }: Change,
    session: ClientSession,
  ): Promise<{ categoryId?: string; cityId?: string }> {
    const categoryId = categorySlug
      ? await this.repository.categoryId(categorySlug, session)
      : undefined;
    const cityId = citySlug ? await this.repository.cityId(citySlug, session) : undefined;
    const unknown = [
      ...(categoryId === null ? [{ path: 'categorySlug', message: 'Unknown service' }] : []),
      ...(cityId === null ? [{ path: 'citySlug', message: 'Unknown city' }] : []),
    ];
    if (unknown.length > 0) throw new DomainError(400, 'VALIDATION_FAILED', unknown);
    return { ...(categoryId && { categoryId }), ...(cityId && { cityId }) };
  }

  private async insert(request: CreateProductRequest, session: ClientSession): Promise<string> {
    const references = await this.referencesOf(request, session);
    if (await this.repository.isSlugTaken(request.slug, session)) {
      throw new DomainError(409, 'SLUG_TAKEN');
    }
    return this.repository.insert(
      {
        ...request,
        ...references,
        status: 'hidden',
        order: (await this.repository.lastOrder(session)) + 1,
        fromPriceMinor: 0,
        ratingAvg: 0,
        ratingCount: 0,
        currencyBase: 'AED',
        freeCancellation: request.cancellation.kind === 'free_until_hours',
        deletedAt: null,
      },
      session,
    );
  }

  private async referencesOf(request: CreateProductRequest, session: ClientSession) {
    const categoryId = await this.repository.categoryId(request.categorySlug, session);
    const cityId = await this.repository.cityId(request.citySlug, session);
    const unknown = [
      ...(categoryId ? [] : [{ path: 'categorySlug', message: 'Unknown service' }]),
      ...(cityId ? [] : [{ path: 'citySlug', message: 'Unknown city' }]),
    ];
    if (!categoryId || !cityId) throw new DomainError(400, 'VALIDATION_FAILED', unknown);
    return { categoryId, cityId };
  }
}
