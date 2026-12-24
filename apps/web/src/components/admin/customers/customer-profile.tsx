import { formatMoney, type CustomerDetail } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { formatMoment } from '@/components/admin/ui/format-date';
import { PageHeader } from '@/components/admin/ui/page-header';
import { bookingsStrings } from '../bookings/strings';
import { Link } from '@/i18n/routing';
import { sourceText, spendText, tripText } from './customer-cells';
import { customerStrings as words } from './strings';

export function CustomerProfile({ person }: { person: CustomerDetail }) {
  const facts = [
    [words.email, person.email],
    [words.phone, person.phone],
    [words.columns.bookings, String(person.bookings)],
    [words.columns.spend, spendText(person)],
    [words.columns.trip, tripText(person)],
    [words.columns.source, sourceText(person)],
  ];
  return (
    <>
      <PageHeader eyebrow={words.eyebrow} title={person.name} />
      <Card title={words.summary}>
        <dl className="grid gap-3 sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs font-semibold text-ink-muted">{label}</dt>
              <dd className="font-bold [overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card title={words.bookings}>
        <ul aria-label={words.bookings} className="divide-y divide-line text-sm">
          {person.orders.map((order) => (
            <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <Link
                href={`/admin/bookings/${order.id}`}
                className="inline-flex min-h-11 items-center font-bold underline"
              >
                {order.reference}
              </Link>
              <span>{words.bookedOn(formatMoment(order.bookedAt))}</span>
              <span>{bookingsStrings.statuses[order.status]}</span>
              <span className="font-semibold">{formatMoney(order.totalMinor, 'AED', 'en')}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
