import { Body, Param, Patch, Post, Req } from '@nestjs/common';
import {
  createVariantRequestSchema,
  updateVariantRequestSchema,
  type UpdateVariantRequest,
  type CreateVariantRequest,
  type Variant,
} from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { VariantService } from './variant.service';

@AdminController('catalog/products/:productId/variants')
export class VariantsController {
  constructor(private readonly variants: VariantService) {}

  /** The service also asks for `pricing.write`. */
  @Post()
  @Can('catalog.write')
  create(
    @Param('productId') productId: string,
    @Body(new ZodPipe(createVariantRequestSchema)) body: CreateVariantRequest,
    @Req() request: StaffRequest,
  ): Promise<Variant> {
    return this.variants.create(productId, body, request.staff);
  }

  @Patch(':variantId')
  @Can('catalog.write')
  update(
    @Param('productId') productId: string,
    @Param('variantId') variantId: string,
    @Body(new ZodPipe(updateVariantRequestSchema)) body: UpdateVariantRequest,
    @Req() request: StaffRequest,
  ): Promise<Variant> {
    return this.variants.update(productId, variantId, body, request.staff);
  }
}
