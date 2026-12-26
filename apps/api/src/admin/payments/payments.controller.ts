import { Get, Query, Req, StreamableFile } from '@nestjs/common';
import {
  paymentExportQuerySchema,
  paymentListQuerySchema,
  type PaymentExportQuery,
  type PaymentList,
  type PaymentListQuery,
} from '@safeadventures/shared';
import { StrictLimit } from '../../common/strict-limit.decorator';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { PaymentListService } from './payment-list.service';

@AdminController('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentListService) {}

  @Get()
  @Can('reports.read')
  list(@Query(new ZodPipe(paymentListQuerySchema)) query: PaymentListQuery): Promise<PaymentList> {
    return this.payments.list(query);
  }

  @Get('export.csv')
  @Can('reports.read')
  @StrictLimit(5)
  async export(
    @Query(new ZodPipe(paymentExportQuerySchema)) query: PaymentExportQuery,
    @Req() request: StaffRequest,
  ): Promise<StreamableFile> {
    const { filename, csv } = await this.payments.export(query, request.staff);
    return new StreamableFile(Buffer.from(csv, 'utf8'), {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="${filename}"`,
    });
  }
}
