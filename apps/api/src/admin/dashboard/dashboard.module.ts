import { Module } from '@nestjs/common';
import { ClosureModule } from '../../commerce/closures/closure.module';
import { DashboardController } from './dashboard.controller';
import { DashboardRepository } from './dashboard.repository';
import { DashboardService } from './dashboard.service';
import { ManifestController } from './manifest.controller';
import { ManifestRepository } from './manifest.repository';
import { ManifestService } from './manifest.service';
import { ReportsController } from './reports.controller';
import { TourReportRepository } from './tour-report.repository';
import { TourReportService } from './tour-report.service';

/** Registered in the app at the dashboard cut-over (B33); until then only specs load it. */
@Module({
  imports: [ClosureModule],
  controllers: [DashboardController, ReportsController, ManifestController],
  providers: [
    DashboardRepository,
    DashboardService,
    TourReportRepository,
    TourReportService,
    ManifestRepository,
    ManifestService,
  ],
})
export class DashboardModule {}
