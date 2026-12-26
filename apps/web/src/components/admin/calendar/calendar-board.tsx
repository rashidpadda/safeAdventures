'use client';

import type { Product } from '@safeadventures/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { confirmLeave } from '@/components/admin/ui/leave-guard';
import { StaleNotice } from '@/components/admin/ui/stale-notice';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { Tabs } from '@/components/admin/ui/tabs';
import { useMediaQuery } from '@/components/admin/ui/use-media-query';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { shiftMonth, shiftWeek, type CalendarView } from './calendar-view';
import { CloseDialog } from './close-dialog';
import { LEVEL_STYLES } from './day-cell';
import { DayPanel } from './day-panel';
import { monthTitle } from './date-words';
import { DayStrip } from './day-strip';
import { MonthGrid, type DaysProps } from './month-grid';
import { calendarStrings as words } from './strings';
import { useCalendarDays } from './use-calendar-days';
import { WeekList } from './week-list';

const VIEWS = ['month', 'week'] as const;
const PANEL_ID = 'calendar-days';

const LAYOUTS = { month: MonthGrid, week: WeekList, strip: DayStrip };

function Days({ view, ...props }: DaysProps & { view: keyof typeof LAYOUTS }) {
  const Layout = LAYOUTS[view];
  return <Layout {...props} />;
}

/** One tour's days: the grid or week, and the selected day beside it. */
export function CalendarBoard({ tour, today }: { tour: Product; today: string }) {
  const [chosenView, setView] = useState<CalendarView>('month');
  // A phone has its own layout: a strip of the month's days (board `AdminCalendarMobile`).
  const isPhone = useMediaQuery('(max-width: 767px)');
  const view = isPhone ? 'month' : chosenView;
  const [isPhoneMonth, setPhoneMonth] = useState(false);
  const layout = isPhone ? (isPhoneMonth ? 'month' : 'strip') : view;
  const [selected, setSelected] = useState(today);
  const [isClosing, setClosing] = useState(false);
  // Part of the panel's key: after a closing it starts again from what was saved.
  const [closedCount, setClosedCount] = useState(0);
  const { state, isStale, reload, refresh } = useCalendarDays(tour.id, selected, view);
  // Choosing another day would drop what is typed for this one, so it asks first.
  const select = (date: string) => {
    if (date !== selected && confirmLeave()) setSelected(date);
  };
  const step = (by: number) =>
    select(view === 'month' ? shiftMonth(selected, by) : shiftWeek(selected, by));
  const day = state.status === 'ready' ? state.data.get(selected) : undefined;

  if (state.status === 'error' && state.error !== 'signedOut') {
    if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
    return <StatePanel kind="error" onRetry={reload} />;
  }
  return (
    <>
      {isStale ? <StaleNotice onRefresh={refresh} /> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          aria-label={words.previous(view)}
          onClick={() => step(-1)}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </Button>
        <h2 className="min-w-40 text-center text-lg font-extrabold">{monthTitle(selected)}</h2>
        <Button variant="outline" size="sm" aria-label={words.next(view)} onClick={() => step(1)}>
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Button>
        <Button variant="outline" size="sm" onClick={() => select(today)}>
          {words.today}
        </Button>
        <Button size="sm" className="ms-auto" onClick={() => confirmLeave() && setClosing(true)}>
          {words.closeDates}
        </Button>
      </div>
      {isPhone ? (
        <button
          type="button"
          className="min-h-11 text-sm font-bold underline"
          onClick={() => setPhoneMonth(!isPhoneMonth)}
        >
          {isPhoneMonth ? words.dayView : words.monthView}
        </button>
      ) : (
        <Tabs
          label={words.viewsLabel}
          value={view}
          onChange={setView}
          panelId={PANEL_ID}
          items={VIEWS.map((id) => ({ id, label: words.views[id] }))}
        />
      )}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div
          id={PANEL_ID}
          role={isPhone ? undefined : 'tabpanel'}
          aria-label={isPhone ? undefined : words.views[view]}
          className="min-w-0"
        >
          {state.status === 'ready' ? (
            <Days view={layout} days={state.data} selected={selected} onSelect={select} />
          ) : (
            <StatePanel kind="loading" />
          )}
          <ul aria-label={words.legend} className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
            {(['low', 'mid', 'high', 'closed'] as const).map((level) => (
              <li key={level} className={cn('rounded-md border px-2 py-1', LEVEL_STYLES[level])}>
                {words.levels[level]}
              </li>
            ))}
          </ul>
        </div>
        {day ? (
          <DayPanel
            key={`${tour.id}|${day.date}|${closedCount}`}
            tour={tour}
            day={day}
            isPast={day.date < today}
            onSaved={refresh}
          />
        ) : null}
      </div>
      {isClosing ? (
        <CloseDialog
          tour={tour}
          // Closing begins today at the earliest, whichever day is being looked at.
          start={selected < today ? today : selected}
          today={today}
          onClose={() => setClosing(false)}
          onClosed={() => {
            setClosing(false);
            setClosedCount((count) => count + 1);
            refresh();
          }}
        />
      ) : null}
    </>
  );
}
