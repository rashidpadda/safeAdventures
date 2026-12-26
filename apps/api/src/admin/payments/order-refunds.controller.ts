import { Body, Param, Post, Req } from '@nestjs/common';
import {
  refundRequestSchema,
  type RefundRequest,
  type RefundResponse,
} from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { OrderRefundService } from './order-refund.service';

@AdminController('orders')
export class OrderRefundsController {
  constructor(private readonly refunds: OrderRefundService) {}

  @Post(':id/refunds')
  @Can('refunds.issue')
  refund(
    @Param('id') id: string,
    @Body(new ZodPipe(refundRequestSchema)) body: RefundRequest,
    @Req() request: StaffRequest,
  ): Promise<RefundResponse> {
    return this.refunds.refund(id, body, request.staff);
  }
}
