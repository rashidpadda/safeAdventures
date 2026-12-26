import { Body, Get, Param, Patch, Post, Req } from '@nestjs/common';
import {
  createPromoRequestSchema,
  updatePromoRequestSchema,
  type CreatePromoRequest,
  type Promo,
  type UpdatePromoRequest,
} from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { PromoService } from './promo.service';

@AdminController('promos')
export class PromosController {
  constructor(private readonly promos: PromoService) {}

  @Get()
  @Can('pricing.write')
  list(): Promise<Promo[]> {
    return this.promos.list();
  }

  @Post()
  @Can('pricing.write')
  create(
    @Body(new ZodPipe(createPromoRequestSchema)) body: CreatePromoRequest,
    @Req() request: StaffRequest,
  ): Promise<Promo> {
    return this.promos.create(body, request.staff);
  }

  @Patch(':promoId')
  @Can('pricing.write')
  update(
    @Param('promoId') promoId: string,
    @Body(new ZodPipe(updatePromoRequestSchema)) body: UpdatePromoRequest,
    @Req() request: StaffRequest,
  ): Promise<Promo> {
    return this.promos.update(promoId, body, request.staff);
  }
}
