import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard.controller';
import { DashboardRepository } from './dashboard.repository';
import { DashboardService } from './dashboard.service';
import { ReportsController } from './reports.controller';
import { TourReportRepository } from './tour-report.repository';
import { TourReportService } from './tour-report.service';

/** Registered in the app at the dashboard cut-over (B33); until then only specs load it. */
@Module({
  controllers: [DashboardController, ReportsController],
  providers: [DashboardRepository, DashboardService, TourReportRepository, TourReportService],
})
export class DashboardModule {}
