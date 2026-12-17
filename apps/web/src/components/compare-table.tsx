import type { CurrencyCode, Localized } from '@safeadventures/shared';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { COMPARE_MAX } from '@/content/desert';
import { CHIP_KEYS, categoryChip } from '@/lib/listing-filters';
import { Price } from './price';
import type { ListingEntry } from './listing-state';

const pick = (value: Localized, locale: string) =>
  (locale === 'ar' ? value.ar : value.en) || value.en;

/** "8 AM" from "08:00" (UTC so server and browser agree). */
function formatSlot(slot: string, locale: string) {
  const [h = '0', m = '0'] = slot.split(':');
  return new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: m === '00' || m === '0' ? undefined : '2-digit',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(1970, 0, 1, Number(h), Number(m))));
}

/**
 * Rows: the first product of each trip type (catalog order of the types in CHIP_KEYS) come first,
 * then the remaining products in catalog order, up to COMPARE_MAX. Deterministic for a given catalog.
 */
export function compareRows(entries: readonly ListingEntry[]): ListingEntry[] {
  const chipped = entries.filter((entry) => categoryChip(entry) !== null);
  const firsts = CHIP_KEYS.flatMap((key) => {
    const first = chipped.find((entry) => categoryChip(entry) === key);
    return first ? [first] : [];
  });
  const rest = chipped.filter((entry) => !firsts.includes(entry));
  return [...firsts, ...rest].slice(0, COMPARE_MAX);
}

/**
 * "Compare the safaris": desktop only (hidden below `md`, no stacked cards on phones). Rows are the
 * products that have a trip-type chip, in catalog order; every cell is catalog data. There is no
 * Food or Car column: the catalog has no reliable value for them (Q23).
 */
export function CompareTable({
  entries,
  locale,
  currency,
}: {
  entries: readonly ListingEntry[];
  locale: string;
  currency: CurrencyCode;
}) {
  const t = useTranslations('category.compare');
  const card = useTranslations('category.card');
  const rows = compareRows(entries);
  if (rows.length < 2) return null;
  const head =
    'px-5 py-3.5 text-start text-xs font-bold uppercase tracking-[0.06em] text-ink-muted rtl:tracking-normal';
  return (
    <section
      aria-labelledby="compare-title"
      className="mx-auto hidden max-w-[1320px] px-5 pt-16 sm:px-10 md:block lg:pt-[88px]"
    >
      <p className="inline-flex rounded-lg bg-peach px-3 py-[7px] text-xs font-bold uppercase leading-none tracking-[0.06em] text-terracotta-deep rtl:tracking-normal">
        {t('kicker')}
      </p>
      <h2
        id="compare-title"
        className="mt-3 text-3xl font-extrabold leading-tight tracking-[-0.025em] text-ink lg:text-[40px]"
      >
        {t('title', { count: rows.length })}
      </h2>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{t('lead')}</p>
      <div className="mt-6 overflow-x-auto rounded-2xl bg-surface shadow-card">
        <table className="w-full min-w-[640px] border-collapse text-[15px] text-ink">
          <thead>
            <tr className="border-b border-line bg-ivory">
              <th scope="col" className={head}>
                {t('package')}
              </th>
              <th scope="col" className={head}>
                {t('time')}
              </th>
              <th scope="col" className={head}>
                {t('pickup')}
              </th>
              <th scope="col" className={head + ' text-end'}>
                {t('from')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((entry) => (
              <tr key={entry.slug} className="border-b border-line last:border-0">
                <th scope="row" className="px-5 py-4 text-start font-bold">
                  <Link
                    href={`/${entry.categorySlug}/${entry.slug}`}
                    className="inline-flex min-h-11 items-center hover:underline"
                  >
                    {pick(entry.title, locale)}
                  </Link>
                </th>
                <td className="px-5 py-4">
                  {entry.durationMinutes < 60
                    ? card('mins', { value: entry.durationMinutes })
                    : card('hrs', { value: Math.round((entry.durationMinutes / 60) * 10) / 10 })}
                </td>
                <td className="px-5 py-4">
                  {entry.pickup ? formatSlot(entry.pickup, locale) : '—'}
                </td>
                <td className="px-5 py-4 text-end font-extrabold whitespace-nowrap">
                  <Price
                    amountMinor={entry.fromPriceMinor}
                    currency={currency}
                    locale={locale}
                    trim
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
