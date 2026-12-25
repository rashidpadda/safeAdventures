import { Body, Delete, Get, Param, Patch, Post, Req } from '@nestjs/common';
import {
  createPriceRuleRequestSchema,
  updatePriceRuleRequestSchema,
  type CreatePriceRuleRequest,
  type PriceRuleRecord,
  type UpdatePriceRuleRequest,
} from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { PriceRuleService } from './price-rule.service';

@AdminController('catalog/variants/:variantId/price-rules')
export class PriceRulesController {
  constructor(private readonly rules: PriceRuleService) {}

  @Get()
  @Can('pricing.write')
  list(@Param('variantId') variantId: string): Promise<PriceRuleRecord[]> {
    return this.rules.list(variantId);
  }

  @Post()
  @Can('pricing.write')
  create(
    @Param('variantId') variantId: string,
    @Body(new ZodPipe(createPriceRuleRequestSchema)) body: CreatePriceRuleRequest,
    @Req() request: StaffRequest,
  ): Promise<PriceRuleRecord> {
    return this.rules.create(variantId, body, request.staff);
  }

  @Patch(':ruleId')
  @Can('pricing.write')
  update(
    @Param('variantId') variantId: string,
    @Param('ruleId') ruleId: string,
    @Body(new ZodPipe(updatePriceRuleRequestSchema)) body: UpdatePriceRuleRequest,
    @Req() request: StaffRequest,
  ): Promise<PriceRuleRecord> {
    return this.rules.update(variantId, ruleId, body, request.staff);
  }

  @Delete(':ruleId')
  @Can('pricing.write')
  remove(
    @Param('variantId') variantId: string,
    @Param('ruleId') ruleId: string,
    @Req() request: StaffRequest,
  ): Promise<{ ok: boolean }> {
    return this.rules.remove(variantId, ruleId, request.staff);
  }
}
