import { Body, Get, Param, Post, Req } from '@nestjs/common';
import {
  PARTNER_DECISIONS,
  partnerDecisionRequestSchema,
  type PartnerApplication,
  type PartnerDecision,
  type PartnerDecisionRequest,
} from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import { DomainError } from '../platform/domain-error';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { PartnerService } from './partner.service';

@AdminController('partners/applications')
export class PartnersController {
  constructor(private readonly partners: PartnerService) {}

  @Get()
  @Can('bookings.read')
  list(): Promise<PartnerApplication[]> {
    return this.partners.list();
  }

  @Post(':id/:decision')
  @Can('partners.manage')
  decide(
    @Param('id') id: string,
    @Param('decision') decision: string,
    @Body(new ZodPipe(partnerDecisionRequestSchema)) body: PartnerDecisionRequest,
    @Req() request: StaffRequest,
  ): Promise<PartnerApplication> {
    if (!PARTNER_DECISIONS.includes(decision as PartnerDecision)) {
      throw new DomainError(404, 'NOT_FOUND');
    }
    return this.partners.decide(id, decision as PartnerDecision, body, request.staff);
  }
}
