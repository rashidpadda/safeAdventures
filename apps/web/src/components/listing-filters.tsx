'use client';

import * as Dialog from '@radix-ui/react-dialog';
import {
  convertFromAedMinor,
  formatMoney,
  type CurrencyCode,
  type Localized,
} from '@safeadventures/shared';
import {
  CalendarDays,
  Check,
  ChevronDown,
  Minus,
  Plus,
  MessageCircle,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { WhatsAppLink } from '@/components/site-settings';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import {
  CHIP_KEYS,
  DURATION_KEYS,
  RATING_KEYS,
  SORT_KEYS,
  availableToggles,
  STYLE_KEYS,
  toggleValue,
  type ActiveFilter,
  type ChipKey,
  type SortKey,
} from '@/lib/listing-filters';
import { ADVENTURES } from '@/content/desert';
import { ListingActiveTags } from './listing-active-tags';
import { PRICE_STEP, useListing, type ListingEntry } from './listing-state';
import { PackageCard } from './package-card';
import { RangeSlider } from './range-slider';

const pick = (value: Localized | undefined, locale: string) =>
  (value ? (locale === 'ar' ? value.ar : value.en) || value.en : '') as string;

/** "Fri, 9 Jan" from an ISO date. UTC so server and browser agree. */
function formatDay(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

/** "8 AM" from "08:00". */
function formatSlot(slot: string, locale: string) {
  const [h = '0', m = '0'] = slot.split(':');
  return new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: m === '00' || m === '0' ? undefined : '2-digit',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(1970, 0, 1, Number(h), Number(m))));
}

/** The "Fri, 9 Jan · 3 guests" summary shared by the toolbar, the results header and the dialog. */
function useTripSummary() {
  const t = useTranslations('category.trip');
  const locale = useLocale();
  const { date, pax } = useListing();
  const day = date ? formatDay(date, locale) : t('any');
  return {
    day,
    guests: t('guests', { count: pax }),
    text: `${day} · ${t('guests', { count: pax })}`,
  };
}

/* ------------------------------------------------------------------ chips */

/** Trip-type chips with live counts: one scrollable line on phones, wrapping on desktop. */
export function ListingChips({ className }: { className?: string }) {
  const t = useTranslations('category.chips');
  const { filters, setFilters, counts } = useListing();
  const items: { key: ChipKey | null; count: number }[] = [
    { key: null, count: counts.chips.all },
    ...CHIP_KEYS.filter((key) => counts.chips[key] > 0 || filters.chip === key).map((key) => ({
      key,
      count: counts.chips[key],
    })),
  ];
  return (
    <nav aria-label={t('label')} className={className}>
      <ul className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {items.map(({ key, count }) => {
          const on = filters.chip === key;
          return (
            <li key={key ?? 'all'} className="shrink-0">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setFilters((current) => ({ ...current, chip: key }))}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-full px-[18px] text-sm font-bold transition-colors',
                  on
                    ? 'bg-ink text-white'
                    : 'bg-surface text-ink shadow-[0_0_0_1.5px_var(--line)] hover:bg-stone',
                )}
              >
                {t(key ?? 'all')}
                <span
                  className={cn('ms-2 hidden sm:inline', on ? 'text-white/80' : 'text-ink-muted')}
                >
                  {count}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/* ----------------------------------------------------------- filter groups */

/** One option row: checkbox with a count (sidebar). */
function CheckRow({
  label,
  count,
  checked,
  onChange,
}: {
  label: string;
  count: number;
  checked: boolean;
  onChange: () => void;
}) {
  const disabled = count === 0 && !checked;
  return (
    <label
      className={cn(
        'flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-medium text-ink',
        disabled && 'cursor-not-allowed opacity-50',
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-md bg-surface text-white shadow-[0_0_0_1.5px_var(--ink-muted)] peer-checked:bg-ink peer-checked:shadow-[0_0_0_1.5px_var(--ink)] peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100"
      >
        <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
      </span>
      <span className="flex-1">{label}</span>
      <span className="text-sm text-ink-muted">{count}</span>
    </label>
  );
}

/** A switch row (Good to have). */
function SwitchRow({
  label,
  on,
  disabled,
  onToggle,
}: {
  label: string;
  on: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      className={cn('flex min-h-11 items-center justify-between gap-3', disabled && 'opacity-50')}
    >
      <span className="text-[15px] font-medium text-ink">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        disabled={disabled}
        onClick={onToggle}
        className="grid h-11 w-14 shrink-0 place-items-center"
      >
        <span
          aria-hidden
          className={cn(
            'relative block h-7 w-12 rounded-full transition-colors',
            on ? 'bg-terracotta' : 'bg-line',
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 h-6 w-6 rounded-full bg-surface shadow-card transition-all',
              on ? 'start-[22px]' : 'start-0.5',
            )}
          />
        </span>
      </button>
    </div>
  );
}

/** A pill toggle (mobile sheet). */
function Pill({
  label,
  on,
  disabled,
  onClick,
}: {
  label: string;
  on: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-11 items-center rounded-full px-[18px] text-sm font-bold transition-colors disabled:opacity-40',
        on
          ? 'bg-ink text-white'
          : 'bg-surface text-ink shadow-[0_0_0_1.5px_var(--line)] hover:bg-stone',
      )}
    >
      {label}
    </button>
  );
}

function GroupTitle({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <p className="flex items-center justify-between gap-3 text-base font-bold text-ink">
      <span>{children}</span>
      {extra}
    </p>
  );
}

/** Price slider with the two bounds shown in the visitor's currency. */
function PriceControl({ currency, showBounds }: { currency: CurrencyCode; showBounds: boolean }) {
  const t = useTranslations('category.filters');
  const locale = useLocale();
  const { filters, setFilters, priceBounds } = useListing();
  if (!priceBounds) return null;
  const [min, max] = priceBounds;
  const low = filters.priceMin === null ? min : Math.max(filters.priceMin / 100, min);
  const high = filters.priceMax === null ? max : Math.min(filters.priceMax / 100, max);
  const money = (aed: number) =>
    formatMoney(convertFromAedMinor(aed * 100, currency), currency, locale, {
      trimWhole: true,
    }).replace(/\.00$/, '');
  return (
    <div>
      <RangeSlider
        min={min}
        max={max}
        step={PRICE_STEP}
        value={[low, high]}
        minLabel={t('priceMin')}
        maxLabel={t('priceMax')}
        formatValue={money}
        onChange={([a, b]) =>
          setFilters((current) => ({
            ...current,
            // The full range means "no price filter".
            priceMin: a <= min ? null : a * 100,
            priceMax: b >= max ? null : b * 100,
          }))
        }
      />
      {showBounds ? (
        <div className="mt-2 flex gap-2.5">
          {[low, high].map((aed, index) => (
            <output
              key={index}
              className="flex h-[42px] flex-1 items-center rounded-xl bg-surface px-3.5 text-sm text-ink shadow-[0_0_0_1.5px_var(--line)]"
            >
              {money(aed)}
            </output>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Collapsible group of the desktop sidebar. */
function SidebarGroup({
  id,
  title,
  first,
  children,
}: {
  id: string;
  title: string;
  first?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div className={cn('py-5', !first && 'border-t border-line')}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`filter-${id}`}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-start text-base font-bold text-ink"
      >
        {title}
        <ChevronDown
          className={cn(
            'h-5 w-5 text-ink-muted transition-transform',
            !open && '-rotate-90 rtl:rotate-90',
          )}
          aria-hidden
        />
      </button>
      <div id={`filter-${id}`} hidden={!open} className="mt-1">
        {children}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- sidebar */

/** Desktop sidebar (from lg): groups, then the dark "Not sure which one?" card. */
export function ListingSidebar({ currency }: { currency: CurrencyCode }) {
  const t = useTranslations('category');
  const { filters, setFilters, counts, clearAll, tags, priceBounds, entries } = useListing();
  const toggleKeys = availableToggles(entries);
  const flip = <K extends 'durations' | 'styles' | 'ratings' | 'toggles'>(
    group: K,
    value: string,
  ) =>
    setFilters((current) => ({
      ...current,
      [group]: toggleValue(current[group] as string[], value),
    }));
  return (
    <aside aria-label={t('filters.title')} className="hidden lg:block">
      <div className="flex min-h-11 items-center justify-between">
        <h2 className="text-xl font-extrabold text-ink">{t('filters.title')}</h2>
        <button
          type="button"
          onClick={clearAll}
          disabled={!tags.length}
          className="inline-flex min-h-11 items-center px-1 text-[13.5px] font-bold text-terracotta-deep underline-offset-4 hover:underline disabled:opacity-40"
        >
          {t('filters.clear')}
        </button>
      </div>
      {priceBounds ? (
        <SidebarGroup id="price" title={t('filters.price')} first>
          <PriceControl currency={currency} showBounds />
        </SidebarGroup>
      ) : null}
      <SidebarGroup id="duration" title={t('filters.duration')} first={!priceBounds}>
        {DURATION_KEYS.map((key) => (
          <CheckRow
            key={key}
            label={t(`durations.${key}`)}
            count={counts.durations[key]}
            checked={filters.durations.includes(key)}
            onChange={() => flip('durations', key)}
          />
        ))}
      </SidebarGroup>
      <SidebarGroup id="style" title={t('filters.style')}>
        {STYLE_KEYS.map((key) => (
          <CheckRow
            key={key}
            label={t(`styles.${key}`)}
            count={counts.styles[key]}
            checked={filters.styles.includes(key)}
            onChange={() => flip('styles', key)}
          />
        ))}
      </SidebarGroup>
      <SidebarGroup id="good" title={t('filters.good')}>
        {toggleKeys.map((key) => (
          <SwitchRow
            key={key}
            label={t(`toggles.${key}`)}
            on={filters.toggles.includes(key)}
            disabled={counts.toggles[key] === 0 && !filters.toggles.includes(key)}
            onToggle={() => flip('toggles', key)}
          />
        ))}
      </SidebarGroup>
      <SidebarGroup id="rating" title={t('filters.rating')}>
        {RATING_KEYS.map((key) => (
          <CheckRow
            key={key}
            label={t(`ratings.r${key.replace('.', '')}`)}
            count={counts.ratings[key]}
            checked={filters.ratings.includes(key)}
            onChange={() => flip('ratings', key)}
          />
        ))}
      </SidebarGroup>
      <HelpCard className="mt-2" />
    </aside>
  );
}

/** The dark "Not sure which one?" card with the WhatsApp action. Also used on phones, above the guide. */
export function HelpCard({ className }: { className?: string }) {
  const t = useTranslations('category.help');
  return (
    <div className={cn('rounded-[18px] bg-ink p-[18px] text-white', className)}>
      <p className="text-base font-extrabold leading-snug">{t('title')}</p>
      <p className="mt-1.5 text-[13.5px] leading-normal text-white/80">{t('text')}</p>
      <Button asChild variant="whatsapp" size="md" className="mt-3.5 w-full">
        <WhatsAppLink message={t('message')}>
          <MessageCircle className="h-[18px] w-[18px]" aria-hidden />
          {t('cta')}
        </WhatsAppLink>
      </Button>
    </div>
  );
}

/* -------------------------------------------------------- date and guests */

/** Date and guests: only carried to the product page as `date` and `pax`; it does not filter the list. */
function TripButton({ iconOnly, className }: { iconOnly?: boolean; className?: string }) {
  const t = useTranslations('category.trip');
  const { date, pax, setTrip } = useListing();
  const { text } = useTripSummary();
  const [open, setOpen] = useState(false);
  const [draftDate, setDraftDate] = useState(date);
  const [draftPax, setDraftPax] = useState(pax);
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setDraftDate(date);
          setDraftPax(pax);
        }
        setOpen(next);
      }}
    >
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label={iconOnly ? `${t('button')}: ${text}` : undefined}
          className={cn(
            'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-surface text-sm font-semibold text-ink shadow-[0_0_0_1.5px_var(--line)] transition-colors hover:bg-stone',
            iconOnly ? 'w-11' : 'px-4',
            className,
          )}
        >
          <CalendarDays className="h-[18px] w-[18px]" aria-hidden />
          {iconOnly ? null : text}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/50 motion-safe:animate-[fade-in_0.2s_ease-out]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed start-1/2 top-1/2 z-50 w-[min(92vw,380px)] -translate-x-1/2 -translate-y-1/2 rounded-3xl bg-surface p-5 shadow-card focus:outline-none rtl:translate-x-1/2"
        >
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-lg font-extrabold text-ink">
              {t('dialogTitle')}
            </Dialog.Title>
            <Dialog.Close
              aria-label={t('close')}
              className="grid h-11 w-11 place-items-center rounded-xl bg-stone text-ink"
            >
              <X className="h-5 w-5" aria-hidden />
            </Dialog.Close>
          </div>
          <label className="mt-4 block text-sm font-semibold text-ink" htmlFor="listing-date">
            {t('date')}
          </label>
          <input
            id="listing-date"
            type="date"
            value={draftDate}
            onChange={(event) => setDraftDate(event.target.value)}
            className="mt-1.5 h-12 w-full rounded-xl bg-surface px-3.5 text-[15px] text-ink shadow-[0_0_0_1.5px_var(--line)]"
          />
          <p className="mt-4 text-sm font-semibold text-ink" id="listing-guests">
            {t('guestsLabel')}
          </p>
          <div
            className="mt-1.5 flex items-center gap-3"
            role="group"
            aria-labelledby="listing-guests"
          >
            <button
              type="button"
              aria-label={t('fewer')}
              disabled={draftPax <= 1}
              onClick={() => setDraftPax((n) => Math.max(1, n - 1))}
              className="grid h-11 w-11 place-items-center rounded-full bg-stone text-ink disabled:opacity-40"
            >
              <Minus className="h-4 w-4" aria-hidden />
            </button>
            <output aria-live="polite" className="min-w-8 text-center text-lg font-bold text-ink">
              {draftPax}
            </output>
            <button
              type="button"
              aria-label={t('more')}
              disabled={draftPax >= 20}
              onClick={() => setDraftPax((n) => Math.min(20, n + 1))}
              className="grid h-11 w-11 place-items-center rounded-full bg-stone text-ink disabled:opacity-40"
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <Button
            className="mt-5 w-full"
            size="md"
            onClick={() => {
              setTrip({ date: draftDate, pax: draftPax });
              setOpen(false);
            }}
          >
            {t('apply')}
          </Button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ------------------------------------------------------------------- sort */

function SortSelect({ className }: { className?: string }) {
  const t = useTranslations('category.sort');
  const { sort, setSort } = useListing();
  return (
    <label
      className={cn(
        'relative inline-flex min-h-11 items-center rounded-xl bg-surface text-sm font-semibold text-ink shadow-[0_0_0_1.5px_var(--line)]',
        className,
      )}
    >
      <span className="sr-only">{t('label')}</span>
      <span aria-hidden className="hidden ps-4 text-ink-muted lg:inline">
        {t('prefix')}
      </span>
      <select
        value={sort}
        onChange={(event) => setSort(event.target.value as SortKey)}
        className="h-11 w-full min-w-0 cursor-pointer appearance-none rounded-xl bg-transparent pe-9 ps-4 font-semibold lg:ps-1.5"
      >
        {SORT_KEYS.map((key) => (
          <option key={key} value={key}>
            {t(`options.${key}`)}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute end-3 h-4 w-4 text-ink-muted"
        aria-hidden
      />
    </label>
  );
}

/* ---------------------------------------------------------- mobile toolbar */

/** Phone toolbar (below lg): Filters button with a count badge, sort, trip button, results line, and the sheet. */
export function ListingToolbar({ currency }: { currency: CurrencyCode }) {
  const t = useTranslations('category');
  const { filters, setFilters, counts, clearAll, tags, visible, entries } = useListing();
  const toggleKeys = availableToggles(entries);
  const { text } = useTripSummary();
  const [open, setOpen] = useState(false);
  const flip = <K extends 'durations' | 'styles'>(group: K, value: string) =>
    setFilters((current) => ({
      ...current,
      [group]: toggleValue(current[group] as string[], value),
    }));
  return (
    <div className="lg:hidden">
      {/* Under 440px Sort takes its own row: the longest option does not fit beside the buttons. */}
      <div className="flex flex-wrap items-center gap-2.5 min-[440px]:flex-nowrap">
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger asChild>
            <button
              type="button"
              className="relative inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-surface px-4 text-sm font-bold text-ink shadow-[0_0_0_1.5px_var(--line)] min-[440px]:flex-none"
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden />
              {t('filters.title')}
              {tags.length ? (
                <span
                  aria-label={t('toolbar.active', { count: tags.length })}
                  className="grid h-5 min-w-5 place-items-center rounded-full bg-terracotta-deep px-1 text-xs font-bold text-white"
                >
                  {tags.length}
                </span>
              ) : null}
            </button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/50 motion-safe:animate-[fade-in_0.2s_ease-out]" />
            <Dialog.Content
              aria-describedby={undefined}
              className="fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-[28px] bg-surface shadow-card focus:outline-none"
            >
              <span aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line" />
              <div className="grid grid-cols-[1fr_auto_1fr] items-center px-3 pb-1 pt-1">
                <Dialog.Close
                  aria-label={t('sheet.close')}
                  className="grid h-11 w-11 place-items-center rounded-xl text-ink"
                >
                  <X className="h-5 w-5" aria-hidden />
                </Dialog.Close>
                <Dialog.Title className="text-lg font-extrabold text-ink">
                  {t('filters.title')}
                </Dialog.Title>
                <button
                  type="button"
                  onClick={clearAll}
                  disabled={!tags.length}
                  className="min-h-11 justify-self-end px-2 text-sm font-bold text-terracotta-deep disabled:opacity-40"
                >
                  {t('filters.clear')}
                </button>
              </div>
              <div className="grid gap-6 overflow-y-auto px-5 pb-6 pt-3">
                <div>
                  <GroupTitle>{t('filters.tripType')}</GroupTitle>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {CHIP_KEYS.map((key) => (
                      <Pill
                        key={key}
                        label={t(`chips.${key}`)}
                        on={filters.chip === key}
                        disabled={counts.chips[key] === 0 && filters.chip !== key}
                        onClick={() =>
                          setFilters((current) => ({
                            ...current,
                            chip: current.chip === key ? null : key,
                          }))
                        }
                      />
                    ))}
                  </div>
                </div>
                <PriceGroup currency={currency} />
                <div>
                  <GroupTitle>{t('filters.duration')}</GroupTitle>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {DURATION_KEYS.map((key) => (
                      <Pill
                        key={key}
                        label={t(`durations.${key}`)}
                        on={filters.durations.includes(key)}
                        disabled={counts.durations[key] === 0 && !filters.durations.includes(key)}
                        onClick={() => flip('durations', key)}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <GroupTitle>{t('filters.style')}</GroupTitle>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {STYLE_KEYS.map((key) => (
                      <Pill
                        key={key}
                        label={t(`styles.${key}`)}
                        on={filters.styles.includes(key)}
                        disabled={counts.styles[key] === 0 && !filters.styles.includes(key)}
                        onClick={() => flip('styles', key)}
                      />
                    ))}
                  </div>
                </div>
                <div className="border-t border-line pt-2">
                  {toggleKeys.map((key) => (
                    <SwitchRow
                      key={key}
                      label={t(`toggles.${key}`)}
                      on={filters.toggles.includes(key)}
                      disabled={counts.toggles[key] === 0 && !filters.toggles.includes(key)}
                      onToggle={() =>
                        setFilters((current) => ({
                          ...current,
                          toggles: toggleValue(current.toggles, key),
                        }))
                      }
                    />
                  ))}
                </div>
              </div>
              <div className="border-t border-line bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <Dialog.Close asChild>
                  <Button className="h-12 w-full" size="md">
                    {t('sheet.show', { count: visible.length })}
                  </Button>
                </Dialog.Close>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <SortSelect className="order-last min-w-0 basis-full min-[440px]:order-none min-[440px]:flex-1 min-[440px]:basis-0" />
        <TripButton iconOnly />
      </div>
      <p className="mt-3.5 text-sm font-semibold text-ink">
        {t('results.count', { count: visible.length })}
        <span className="font-medium text-ink-muted"> · {text}</span>
      </p>
    </div>
  );
}

/** Price group of the sheet: title with the range, then the slider. */
function PriceGroup({ currency }: { currency: CurrencyCode }) {
  const t = useTranslations('category.filters');
  const locale = useLocale();
  const { filters, priceBounds } = useListing();
  if (!priceBounds) return null;
  const money = (aed: number) =>
    formatMoney(convertFromAedMinor(aed * 100, currency), currency, locale, {
      trimWhole: true,
    }).replace(/\.00$/, '');
  const low = filters.priceMin === null ? priceBounds[0] : filters.priceMin / 100;
  const high = filters.priceMax === null ? priceBounds[1] : filters.priceMax / 100;
  return (
    <div>
      <GroupTitle
        extra={
          <span className="text-sm font-medium text-ink-muted">
            {money(low)} – {money(high)}
          </span>
        }
      >
        {t('price')}
      </GroupTitle>
      <div className="mt-1">
        <PriceControl currency={currency} showBounds={false} />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- results */

function hoursLabel(minutes: number, t: (key: string, values: Record<string, number>) => string) {
  if (minutes < 60) return t('mins', { value: minutes });
  return t('hrs', { value: Math.round((minutes / 60) * 10) / 10 });
}

function tripQuery(date: string, pax: number) {
  const params = new URLSearchParams();
  if (date) params.set('date', date);
  if (date || pax !== 2) params.set('pax', String(pax));
  const query = params.toString();
  return query ? `?${query}` : '';
}

/** Results: desktop header (count, trip button, sort), active tags, the grid, empty state. */
export function ListingResults({ currency }: { currency: CurrencyCode }) {
  const t = useTranslations('category');
  const locale = useLocale();
  const { visible, tags, removeTag, clearAll, filters, popularSlug, date, pax } = useListing();
  const { day, guests } = useTripSummary();
  const query = tripQuery(date, pax);

  const tagLabel = (tag: ActiveFilter) => {
    if (tag.group === 'chip') return t(`chips.${tag.value}`);
    if (tag.group === 'duration') return t(`durations.${tag.value}`);
    if (tag.group === 'style') return t(`styles.${tag.value}`);
    if (tag.group === 'rating') return t(`ratings.r${tag.value.replace('.', '')}`);
    if (tag.group === 'toggle') return t(`toggles.${tag.value}`);
    const money = (aed: number) =>
      formatMoney(convertFromAedMinor(aed, currency), currency, locale, {
        trimWhole: true,
      }).replace(/\.00$/, '');
    return t('tags.price', {
      min: filters.priceMin === null ? t('tags.any') : money(filters.priceMin),
      max: filters.priceMax === null ? t('tags.any') : money(filters.priceMax),
    });
  };

  return (
    <div className="min-w-0">
      <div className="hidden items-center justify-between gap-4 lg:flex">
        <p className="text-base font-bold text-ink" aria-live="polite">
          {t('results.count', { count: visible.length })}{' '}
          <span className="text-sm font-medium text-ink-muted">
            {t('results.for', { day, guests })}
          </span>
        </p>
        <div className="flex gap-2.5">
          <TripButton />
          <SortSelect />
        </div>
      </div>
      <ListingActiveTags
        className="mt-3.5 hidden flex-wrap gap-2 lg:flex"
        tags={tags}
        listLabel={t('tags.list')}
        labelFor={tagLabel}
        removeLabel={(label) => t('tags.remove', { label })}
        onRemove={removeTag}
      />
      {visible.length === 0 ? (
        <div className="mt-6 rounded-2xl bg-surface p-8 text-center shadow-card" role="status">
          <p className="text-lg font-bold text-ink">{t('results.empty')}</p>
          <Button className="mt-4" size="md" onClick={clearAll}>
            {t('results.emptyClear')}
          </Button>
        </div>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 lg:mt-6">
          {visible.map((entry, index) => (
            <li key={entry.slug} className="min-w-0">
              <ListingCard
                entry={entry}
                currency={currency}
                locale={locale}
                query={query}
                popular={entry.slug === popularSlug}
                priority={index < 3}
              />
            </li>
          ))}
        </ul>
      )}
      {visible.length > 0 ? (
        <p className="mt-8 hidden text-center text-[15px] text-ink-muted lg:block">
          {t('results.seenAll', { count: visible.length })}{' '}
          <Link
            href="/#adventures"
            className="font-bold text-terracotta-deep underline-offset-4 hover:underline"
          >
            {t('results.seeAll', { total: ADVENTURES.length })}
          </Link>
        </p>
      ) : null}
    </div>
  );
}

function ListingCard({
  entry,
  currency,
  locale,
  query,
  popular,
  priority,
}: {
  entry: ListingEntry;
  currency: CurrencyCode;
  locale: string;
  query: string;
  popular: boolean;
  priority: boolean;
}) {
  const t = useTranslations('category.card');
  const meta = [hoursLabel(entry.durationMinutes, t)];
  if (entry.pickup) meta.push(t('pickup', { time: formatSlot(entry.pickup, locale) }));
  const label = pick(entry.label, locale);
  return (
    <PackageCard
      stacked
      href={`/${entry.categorySlug}/${entry.slug}${query}`}
      name={pick(entry.title, locale)}
      image={entry.imageKey}
      badge={popular ? t('popular') : label || undefined}
      badgeStar={popular}
      meta={meta}
      includes={entry.includes.map((item) => pick(item, locale))}
      moreIncluded={(count) => t('more', { count })}
      note={entry.note ? pick(entry.note, locale) : undefined}
      rating={
        entry.ratingCount > 0
          ? {
              value: entry.ratingAvg.toFixed(1),
              reviews: t('reviews', { count: entry.ratingCount }),
            }
          : null
      }
      priceMinor={entry.fromPriceMinor}
      currency={currency}
      locale={locale}
      fromLabel={t('from')}
      vatLabel={t('vat')}
      ctaLabel={t('check')}
      wish={{ slug: entry.slug, save: t('save'), saved: t('saved') }}
      priority={priority}
    />
  );
}
