'use client';

import type { AvailabilityDay, Product } from '@safeadventures/shared';
import { useState } from 'react';
import { useStaff } from '@/components/admin/shell/staff-context';
import { ActionError } from '@/components/admin/ui/action-error';
import { Card } from '@/components/admin/ui/card';
import { useLeaveWarning } from '@/components/admin/ui/use-leave-warning';
import { Button } from '@/components/ui/button';
import { CheckboxField, Field, TextArea } from '@/components/ui/field';
import { fullDay } from './date-words';
import { DepartureRow } from './departure-row';
import { ManifestDialog } from './manifest-dialog';
import { calendarStrings as words } from './strings';
import { useDayDraft } from './use-day-draft';

export function DayPanel({
  tour,
  day,
  onSaved,
}: {
  tour: Product;
  day: AvailabilityDay;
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
        <fieldset disabled={draft.isBusy} className="min-w-0 space-y-4">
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
            <Button variant="dark" disabled={!draft.isDirty} onClick={() => void draft.save()}>
              {draft.isBusy ? words.saving : words.save}
            </Button>
            {mayReadBookings ? (
              <Button variant="outline" onClick={() => setListing(true)}>
                {words.guestList}
              </Button>
            ) : null}
          </div>
        </fieldset>
      </Card>
      {isListing ? <ManifestDialog date={day.date} onClose={() => setListing(false)} /> : null}
    </section>
  );
}
