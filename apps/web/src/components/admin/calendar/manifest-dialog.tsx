'use client';

import type { Manifest } from '@safeadventures/shared';
import { Dialog } from '@/components/admin/ui/dialog';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { calendarClient } from './calendar-client';
import { dayAndMonth } from './date-words';
import { calendarStrings as words } from './strings';

/** The manifest of a whole day, one group for each departure. */
function Departures({ entries }: { entries: Manifest }) {
  const groups = new Map<string, Manifest>();
  for (const entry of entries) {
    const name = `${entry.slot} ${entry.title}, ${entry.variant}`;
    groups.set(name, [...(groups.get(name) ?? []), entry]);
  }
  return (
    <div className="space-y-4">
      {[...groups].sort().map(([name, guests]) => (
        <section key={name}>
          <h3 className="font-bold [overflow-wrap:anywhere]">{name}</h3>
          <ul className="divide-y divide-line text-sm">
            {guests.map((guest) => (
              <li key={guest.orderId} className="py-2">
                <span className="font-semibold">{guest.guestName}</span>
                {`, ${words.pax(guest.pax.adult + guest.pax.child + guest.pax.infant)}`}
                <span className="block text-ink-muted [overflow-wrap:anywhere]">
                  {guest.reference} · {guest.phone} · {guest.pickup}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function ManifestDialog({ date, onClose }: { date: string; onClose: () => void }) {
  const { state, reload } = useClientQuery(`manifest|${date}`, async () =>
    (await calendarClient()).manifest(date),
  );
  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={words.guestListOf(dayAndMonth(date))}
      description={words.guestListBody}
    >
      {state.status === 'loading' ? <StatePanel kind="loading" /> : null}
      {state.status === 'error' ? <StatePanel kind="error" onRetry={reload} /> : null}
      {state.status === 'ready' ? (
        state.data.length === 0 ? (
          <StatePanel kind="empty" title={words.noGuests} />
        ) : (
          <Departures entries={state.data} />
        )
      ) : null}
    </Dialog>
  );
}
