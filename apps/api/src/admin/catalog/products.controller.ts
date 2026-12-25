import { Body, Delete, Get, Param, Patch, Post, Req } from '@nestjs/common';
import {
  createProductRequestSchema,
  updateProductRequestSchema,
  type UpdateProductRequest,
  type CreateProductRequest,
  type Product,
} from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { ProductLifecycleService } from './product-lifecycle.service';
import { ProductService } from './product.service';

@AdminController('catalog/products')
export class ProductsController {
  constructor(
    private readonly products: ProductService,
    private readonly lifecycle: ProductLifecycleService,
  ) {}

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

  @Post()
  @Can('catalog.write')
  create(
    @Body(new ZodPipe(createProductRequestSchema)) body: CreateProductRequest,
    @Req() request: StaffRequest,
  ): Promise<Product> {
    return this.products.create(body, request.staff);
  }

  @Patch(':id')
  @Can('catalog.write')
  update(
    @Param('id') id: string,
    @Body(new ZodPipe(updateProductRequestSchema)) body: UpdateProductRequest,
    @Req() request: StaffRequest,
  ): Promise<Product> {
    return this.products.update(id, body, request.staff);
  }

  @Post(':id/duplicate')
  @Can('catalog.write')
  duplicate(@Param('id') id: string, @Req() request: StaffRequest): Promise<Product> {
    return this.lifecycle.duplicate(id, request.staff);
  }

  @Delete(':id')
  @Can('catalog.write')
  remove(@Param('id') id: string, @Req() request: StaffRequest): Promise<{ ok: boolean }> {
    return this.lifecycle.remove(id, request.staff);
  }
}
