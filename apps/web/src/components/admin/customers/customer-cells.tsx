import { formatMoney, type Customer } from '@safeadventures/shared';
import { formatDay } from '@/components/admin/ui/format-date';
import { Link } from '@/i18n/routing';
import { customerStrings as words } from './strings';

export const spendText = (person: Customer) => formatMoney(person.spendMinor, 'AED', 'en');

export function tripText({ nextTrip, lastTrip }: Customer) {
  if (nextTrip) return words.upcoming(formatDay(nextTrip));
  return lastTrip ? formatDay(lastTrip) : words.noTrip;
}

export const sourceText = ({ source }: Customer) => (source ? words.sourceNames[source] : '—');

/** The address of the page holds only the opaque id, never the email. */
export function CustomerName({ person }: { person: Customer }) {
  return (
    <span className="[overflow-wrap:anywhere]">
      <Link
        href={`/admin/customers/${person.id}`}
        className="inline-flex min-h-11 items-center font-bold underline"
      >
        {person.name}
      </Link>
      <span className="block text-xs font-medium text-ink-muted">{person.email}</span>
    </span>
  );
}
