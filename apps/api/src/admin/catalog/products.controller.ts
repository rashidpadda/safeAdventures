import { Get, Param } from '@nestjs/common';
import type { Product } from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import { ProductService } from './product.service';

@AdminController('catalog/products')
export class ProductsController {
  constructor(private readonly products: ProductService) {}

  @Get()
  @Can('catalog.write')
  list(): Promise<Product[]> {
    return this.products.list();
  }

  @Get(':id')
  @Can('catalog.write')
  get(@Param('id') id: string): Promise<Product> {
    return this.products.get(id);
  }
}
