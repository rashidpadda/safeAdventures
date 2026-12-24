import { formatMoney, type Dashboard } from '@safeadventures/shared';
import type { ReactNode } from 'react';
import { Card } from '@/components/admin/ui/card';
import { dashboardStrings as words } from './strings';
import { websiteBookingsOf, weekChangeOf } from './summary';

const money = (amountMinor: number) => formatMoney(amountMinor, 'AED', 'en');

function Kpi({ label, value, detail }: { label: string; value: string; detail: ReactNode }) {
  return (
    // Phones get the Today board's small tiles: two to a row, figure and label only.
    <Card className="max-sm:rounded-[14px] max-sm:px-3.5 max-sm:py-3">
      <p className="text-xs font-semibold text-ink-muted sm:text-[13px] sm:font-bold">{label}</p>
      <p className="mt-1.5 break-words text-[22px] font-extrabold leading-tight tracking-tight sm:mt-2 sm:text-[28px]">
        {value}
      </p>
      <p className="mt-1 text-[13px] text-ink-muted max-sm:hidden">{detail}</p>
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
    <div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4">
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
