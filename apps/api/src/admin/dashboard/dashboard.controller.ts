import { Get, Query, Req } from '@nestjs/common';
import { dashboardQuerySchema, type Dashboard, type DashboardQuery } from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { DashboardService } from './dashboard.service';

@AdminController('dashboard')
export class DashboardController {
  constructor(private readonly dashboards: DashboardService) {}

  /** The service leaves the money out for staff without `reports.read`. */
  @Get()
  @Can('bookings.read')
  dashboard(
    @Query(new ZodPipe(dashboardQuerySchema)) query: DashboardQuery,
    @Req() request: StaffRequest,
  ): Promise<Dashboard> {
    return this.dashboards.dashboard(query, request.staff);
  }
}
