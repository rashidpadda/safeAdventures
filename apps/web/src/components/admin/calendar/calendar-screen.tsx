'use client';

import { gulfDate, type Product } from '@safeadventures/shared';
import { useState } from 'react';
import { useStaff } from '@/components/admin/shell/staff-context';
import { confirmLeave } from '@/components/admin/ui/leave-guard';
import { PageHeader } from '@/components/admin/ui/page-header';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { Field, Select } from '@/components/ui/field';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { toursClient } from '../tours/tours-client';
import { CalendarBoard } from './calendar-board';
import { calendarStrings as words } from './strings';

function TourPicker({ tours }: { tours: Product[] }) {
  const [tourId, setTourId] = useState(tours[0]?.id ?? '');
  const tour = tours.find((entry) => entry.id === tourId);
  if (!tour) return <StatePanel kind="empty" title={words.noTours} />;
  return (
    <>
      <Field id="calendar-tour" label={words.tour} className="max-w-md">
        {(field) => (
          <Select
            {...field}
            value={tourId}
            onChange={(event) => {
              if (confirmLeave()) setTourId(event.target.value);
            }}
          >
            {tours.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.title.en}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <CalendarBoard key={tour.id} tour={tour} today={gulfDate(new Date())} />
    </>
  );
}

function Loaded() {
  const { state, reload } = useClientQuery('calendar-tours', async () =>
    (await toursClient()).list(),
  );
  if (state.status === 'ready') return <TourPicker tours={state.data} />;
  if (state.status === 'loading' || state.error === 'signedOut') {
    return <StatePanel kind="loading" />;
  }
  if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
  return <StatePanel kind="error" onRetry={reload} />;
}

/** The calendar needs `catalog.write` to be read at all. */
export function CalendarScreen() {
  const { permissions } = useStaff();
  return (
    <div className="space-y-6">
      {isMockDataEnabled ? <SampleDataBanner /> : null}
      <PageHeader eyebrow={words.eyebrow} title={words.title} description={words.description} />
      {permissions.includes('catalog.write') ? <Loaded /> : <StatePanel kind="noPermission" />}
    </div>
  );
}
