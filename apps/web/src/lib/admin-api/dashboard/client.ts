/** The dashboard and Today screens talk to this. Types come from the shared contract only. */
import type {
  Dashboard,
  dashboardQuerySchema,
  TourReport,
  tourReportQuerySchema,
} from '@safeadventures/shared';
import type { z } from 'zod';
import type { ClientResult } from '../client-result.ts';

export interface DashboardClient {
  /** Money fields are absent for someone without `reports.read`. */
  dashboard(query: z.input<typeof dashboardQuerySchema>): Promise<ClientResult<Dashboard>>;
  /** Needs `reports.read`. */
  tourReport(query: z.input<typeof tourReportQuerySchema>): Promise<ClientResult<TourReport>>;
}
