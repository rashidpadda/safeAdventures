import type { Dashboard } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { Link } from '@/i18n/routing';
import { dashboardStrings as words } from './strings';

/** Things to act on. Only bookings have a screen to open; applications get theirs with partners. */
export function AttentionCard({ entries }: { entries: Dashboard['attention'] }) {
  return (
    <Card
      title={words.attention}
      description={entries.length > 0 ? words.open(entries.length) : undefined}
    >
      {entries.length === 0 ? (
        <p className="text-sm text-ink-muted">{words.nothingOpen}</p>
      ) : (
        <ul className="divide-y divide-line">
          {entries.map((entry, index) => (
            <li key={index} className="py-3 first:pt-0 last:pb-0">
              <p className="text-sm font-bold">{words.attentionTitles[entry.type]}</p>
              <p className="break-words text-[13px] text-ink-muted">
                {entry.type === 'partner_application' ? '' : `${entry.reference} · `}
                {entry.text}
              </p>
              {entry.type === 'partner_application' ? null : (
                <Link
                  href={`/admin/bookings/${entry.orderId}`}
                  aria-label={`${words.openBooking} ${entry.reference}`}
                  className="inline-flex min-h-11 items-center text-[13px] font-bold text-terracotta-deep underline underline-offset-4"
                >
                  {words.openBooking}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
