import { Get, Query } from '@nestjs/common';
import {
  tourReportQuerySchema,
  type TourReport,
  type TourReportQuery,
} from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import { ZodPipe } from '../platform/zod.pipe';
import { TourReportService } from './tour-report.service';

@AdminController('reports')
export class ReportsController {
  constructor(private readonly tours: TourReportService) {}

  @Get('tours')
  @Can('reports.read')
  tourReport(
    @Query(new ZodPipe(tourReportQuerySchema)) query: TourReportQuery,
  ): Promise<TourReport> {
    return this.tours.report(query);
  }
}
