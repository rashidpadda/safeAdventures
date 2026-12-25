import { Injectable } from '@nestjs/common';
import { can, type Dashboard, type DashboardQuery } from '@safeadventures/shared';
import type { StaffMember } from '../platform/staff.guard';
import { toDashboard } from './dashboard.mapper';
import { DashboardRepository } from './dashboard.repository';

/** What only `reports.read` may see. */
const MONEY_FIELDS = [
  'currency',
  'revenueMinor',
  'revenueSameDayLastWeekMinor',
  'refundsMinor',
] as const;

@Injectable()
export class DashboardService {
  constructor(private readonly repository: DashboardRepository) {}

  async dashboard({ date }: DashboardQuery, staff: StaffMember): Promise<Dashboard> {
    const answer: Dashboard = toDashboard(date, await this.repository.day(date));
    if (!can(staff.staffRole, 'reports.read')) {
      for (const field of MONEY_FIELDS) delete answer[field];
    }
    return answer;
  }
}
