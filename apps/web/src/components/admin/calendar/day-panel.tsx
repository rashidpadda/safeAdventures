'use client';

import type { AvailabilityDay, Product } from '@safeadventures/shared';
import { useState } from 'react';
import { useStaff } from '@/components/admin/shell/staff-context';
import { ActionError } from '@/components/admin/ui/action-error';
import { Card } from '@/components/admin/ui/card';
import { useLeaveWarning } from '@/components/admin/ui/use-leave-warning';
import { Button } from '@/components/ui/button';
import { CheckboxField, Field, TextArea } from '@/components/ui/field';
import { bookedFigures } from './calendar-view';
import { dayMonthYear, fullDay } from './date-words';
import { DepartureRow } from './departure-row';
import { ManifestDialog } from './manifest-dialog';
import { StopSalesDialog } from './stop-sales-dialog';
import { calendarStrings as words } from './strings';
import { useDayDraft } from './use-day-draft';

export function DayPanel({
  tour,
  day,
  isPast,
  onSaved,
}: {
  tour: Product;
  day: AvailabilityDay;
  /** A day before today is read, not changed. */
  isPast: boolean;
  onSaved: () => void;
}) {
  const draft = useDayDraft(tour.id, day, onSaved);
  const [isListing, setListing] = useState(false);
  const mayReadBookings = useStaff().permissions.includes('bookings.read');
  useLeaveWarning(draft.isDirty);
  const packageName = (id: string) =>
    tour.variants.find((variant) => variant.id === id)?.name.en ?? '';
  const problem = draft.hasWrong ? words.wrong : draft.refusal;
  return (
    <section aria-label={words.selected}>
      <Card title={fullDay(day.date)} description={day.isClosed ? day.reason : undefined}>
        <div aria-busy={draft.isBusy} className="min-w-0 space-y-4">
          <p className="text-sm font-semibold">
            {bookedFigures(day)
              .map(({ booked, capacity, unit }) => words.headline(booked, capacity, unit))
              .join(' · ')}
          </p>
          {isPast ? <p className="text-sm text-ink-muted">{words.pastDay}</p> : null}
          <fieldset disabled={isPast} className="min-w-0 space-y-4">
            <ul className="space-y-3">
              {day.slots.map((slot) => (
                <DepartureRow
                  key={`${slot.variantId}-${slot.slot}`}
                  slot={slot}
                  name={`${slot.slot} ${packageName(slot.variantId)}`}
                  draft={draft}
                />
              ))}
            </ul>
            <CheckboxField
              id="day-closed"
              label={words.stopSales}
              checked={draft.isClosed}
              onChange={(event) => draft.setClosed(event.target.checked)}
            />
            <Field id="day-note" label={words.note}>
              {(field) => (
                <TextArea
                  {...field}
                  maxLength={500}
                  value={draft.note}
                  onChange={(event) => draft.setNote(event.target.value)}
                />
              )}
            </Field>
          </fieldset>
          {problem || draft.error ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {draft.error ? (
                <ActionError error={draft.error} message={problem ?? undefined} />
              ) : (
                problem
              )}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {isPast ? null : (
              // Not `disabled`: after a save that would drop keyboard focus to the page.
              <Button
                variant="dark"
                aria-disabled={!draft.isDirty || draft.isBusy}
                className="aria-disabled:opacity-50"
                onClick={() => {
                  if (draft.isDirty && !draft.isBusy) void draft.save();
                }}
              >
                {draft.isBusy ? words.saving : words.save}
              </Button>
            )}
            {mayReadBookings ? (
              <Button variant="outline" onClick={() => setListing(true)}>
                {words.guestList}
              </Button>
            ) : null}
          </div>
        </div>
      </Card>
      <StopSalesDialog draft={draft} subject={`${dayMonthYear(day.date)}, ${tour.title.en}`} />
      {isListing ? <ManifestDialog date={day.date} onClose={() => setListing(false)} /> : null}
    </section>
  );
}
