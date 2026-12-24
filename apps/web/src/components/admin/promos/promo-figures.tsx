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
    <dl className="grid gap-3 sm:grid-cols-3">
      {figures.map(([label, value, note]) => (
        <Card key={label}>
          <dt className="text-sm font-semibold text-ink-muted">{label}</dt>
          <dd className="text-2xl font-extrabold">{value}</dd>
          <dd className="text-xs text-ink-muted">{note}</dd>
        </Card>
      ))}
    </dl>
  );
}
