import { Body, Param, Patch, Post, Req } from '@nestjs/common';
import {
  createAddonRequestSchema,
  updateAddonRequestSchema,
  type Addon,
  type CreateAddonRequest,
  type UpdateAddonRequest,
} from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { AddonService } from './addon.service';

/** The service also asks for `pricing.write` when a price is set. */
@AdminController('catalog/products/:productId/addons')
export class AddonsController {
  constructor(private readonly addons: AddonService) {}

  @Post()
  @Can('catalog.write')
  create(
    @Param('productId') productId: string,
    @Body(new ZodPipe(createAddonRequestSchema)) body: CreateAddonRequest,
    @Req() request: StaffRequest,
  ): Promise<Addon> {
    return this.addons.create(productId, body, request.staff);
  }

  @Patch(':addonId')
  @Can('catalog.write')
  update(
    @Param('productId') productId: string,
    @Param('addonId') addonId: string,
    @Body(new ZodPipe(updateAddonRequestSchema)) body: UpdateAddonRequest,
    @Req() request: StaffRequest,
  ): Promise<Addon> {
    return this.addons.update(productId, addonId, body, request.staff);
  }
}
