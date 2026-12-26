import { Get, Param, Query, Req, StreamableFile } from '@nestjs/common';
import {
  customerExportQuerySchema,
  customerListQuerySchema,
  type CustomerDetail,
  type CustomerExportQuery,
  type CustomerListQuery,
} from '@safeadventures/shared';
import { StrictLimit } from '../../common/strict-limit.decorator';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { CustomerService } from './customer.service';

@AdminController('customers')
export class CustomersController {
  constructor(private readonly customers: CustomerService) {}

  @Get()
  @Can('bookings.read')
  list(@Query(new ZodPipe(customerListQuerySchema)) query: CustomerListQuery) {
    return this.customers.list(query);
  }

  @Get('export.csv')
  @Can('customers.export')
  @StrictLimit(5)
  async export(
    @Query(new ZodPipe(customerExportQuerySchema)) query: CustomerExportQuery,
    @Req() request: StaffRequest,
  ): Promise<StreamableFile> {
    const { filename, csv } = await this.customers.export(query, request.staff);
    return new StreamableFile(Buffer.from(csv, 'utf8'), {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="${filename}"`,
    });
  }

  /** Keep last among the GETs: a fixed path such as `export.csv` must be declared before it. */
  @Get(':id')
  @Can('bookings.read')
  detail(@Param('id') id: string): Promise<CustomerDetail> {
    return this.customers.detail(id);
  }
}
