import { Injectable } from '@nestjs/common';
import type { CreateProductRequest, Product } from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { isDuplicateKey } from '../platform/api-exception.filter';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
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
