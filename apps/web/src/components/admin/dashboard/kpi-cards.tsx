import { formatMoney, type Dashboard } from '@safeadventures/shared';
import type { ReactNode } from 'react';
import { Card } from '@/components/admin/ui/card';
import { dashboardStrings as words } from './strings';
import { websiteBookingsOf, weekChangeOf } from './summary';

const money = (amountMinor: number) => formatMoney(amountMinor, 'AED', 'en');

function Kpi({ label, value, detail }: { label: string; value: string; detail: ReactNode }) {
  return (
    <Card>
      <p className="text-[13px] font-bold text-ink-muted">{label}</p>
      <p className="mt-2 text-[28px] font-extrabold leading-tight tracking-tight">{value}</p>
      <p className="mt-1 text-[13px] text-ink-muted">{detail}</p>
    </Card>
  );
}

/** Money cards appear only when the answer holds money, which needs `reports.read`. */
export function KpiCards({ data }: { data: Dashboard }) {
  const { revenueMinor, revenueSameDayLastWeekMinor: lastWeek, refundsMinor } = data;
  const change =
    revenueMinor === undefined || lastWeek === undefined
      ? null
      : weekChangeOf(revenueMinor, lastWeek);
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {revenueMinor === undefined || lastWeek === undefined ? null : (
        <Kpi
          label={words.revenue}
          value={money(revenueMinor)}
          detail={`${change === null ? '' : `${words.change(change)} · `}${words.lastWeek(money(lastWeek))}`}
        />
      )}
      <Kpi
        label={words.newBookings}
        value={String(data.newBookings)}
        detail={words.fromWebsite(websiteBookingsOf(data.bySource))}
      />
      <Kpi
        label={words.guests}
        value={String(data.guestsToday)}
        detail={words.departureCount(data.departures.length)}
      />
      {refundsMinor === undefined ? null : (
        <Kpi
          label={words.refunds}
          value={money(refundsMinor)}
          detail={words.refundCount(data.refundsCount)}
        />
      )}
    </div>
  );
}
