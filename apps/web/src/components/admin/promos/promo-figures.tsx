import { formatMoney, type PromoStats } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { promoStrings as words } from './strings';

const money = (amount: number) => formatMoney(amount, 'AED', 'en');

/** What codes brought in over the last 30 days. */
export function PromoFigures({ totals }: { totals: PromoStats['totals'] }) {
  const { bookings, bookingsWithCode, discountMinor, revenueMinor } = totals;
  const share = bookings === 0 ? 0 : Math.round((bookingsWithCode / bookings) * 100);
  const figures = [
    [words.withCode, `${share}%`, words.share(bookingsWithCode, bookings)],
    [words.discountGiven, money(discountMinor), words.figures],
    [words.revenue, money(revenueMinor), words.afterDiscount],
  ];
  return (
    // Two to a row on a phone, as on its board.
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {figures.map(([label, value, note]) => (
        <Card key={label} className="p-3 last:col-span-2 sm:p-6 sm:last:col-span-1">
          <dt className="text-sm font-semibold text-ink-muted">{label}</dt>
          <dd className="text-xl font-extrabold [overflow-wrap:anywhere] sm:text-2xl">{value}</dd>
          <dd className="text-xs text-ink-muted">{note}</dd>
        </Card>
      ))}
    </dl>
  );
}
