import { Injectable } from '@nestjs/common';
import type { Product } from '@safeadventures/shared';
import { DomainError } from '../platform/domain-error';
import { toProduct } from './product.mapper';
import { ProductRepository } from './product.repository';

@Injectable()
export class ProductService {
  constructor(private readonly repository: ProductRepository) {}

  async list(): Promise<Product[]> {
    return (await this.repository.list()).map(toProduct);
  }

  async get(productId: string): Promise<Product> {
    const tour = await this.repository.find(productId);
    if (!tour) throw new DomainError(404, 'NOT_FOUND');
    return toProduct(tour);
  }
}
