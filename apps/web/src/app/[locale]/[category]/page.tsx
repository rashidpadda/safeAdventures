import { SAFARI_SECTIONS, seedProducts, type CurrencyCode } from '@safeadventures/shared';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ExperiencePhoto } from '@/components/experience-photo';
import { ProductCard } from '@/components/product-card';
import {
  ListingChips,
  ListingResults,
  ListingSidebar,
  ListingToolbar,
} from '@/components/listing-filters';
import { CompareTable } from '@/components/compare-table';
import { ListingHeader } from '@/components/listing-header';
import { ListingProvider, type ListingEntry } from '@/components/listing-state';
import { SafariGuide } from '@/components/safari-guide';
import { SafariCard } from '@/components/safari-card';
import { apiGet, sampleCards, sampleCategories, sampleCities, type Card } from '@/lib/catalog';
import { currentCurrency } from '@/lib/currency';
import { text } from '@/lib/locale';

/** The one category the board layout is built for. */
const DESERT_CATEGORY = 'desert-safaris';

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; category: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { locale, category } = await params;
  const query = await searchParams;
  setRequestLocale(locale);
  const known = sampleCategories().some((item) => item.slug === category);
  if (!known) notFound();
  // The board layout is designed for desert safaris only; other categories keep the generic list.
  if (category === DESERT_CATEGORY) return <DesertListing locale={locale} query={query} />;
  const t = await getTranslations('listing');
  const currency = await currentCurrency();
  const categoryName = sampleCategories().find((item) => item.slug === category);
  const search = new URLSearchParams({ category, pageSize: '60' });
  for (const key of ['city', 'sort', 'duration', 'kind', 'rating'] as const) {
    if (query[key]) search.set(key, query[key] ?? '');
  }
  if (query.maxPrice) search.set('maxPrice', String(Math.round(Number(query.maxPrice) * 100)));
  if (query.instant === 'true') search.set('instant', 'true');
  if (query.freeCancellation === 'true') search.set('freeCancellation', 'true');
  const live = await apiGet<{ items: Card[]; total: number }>(
    `/v1/catalog/products?${search.toString()}`,
  );
  const items = live?.items ?? sampleCards().filter((item) => item.categorySlug === category);
  const cities =
    (await apiGet<{ slug: string; name: { en: string; ar: string } }[]>('/v1/catalog/cities')) ??
    sampleCities();
  const title = categoryName ? text(categoryName.name, locale) : category;
  return (
    <div>
      <section className="relative isolate overflow-hidden bg-brand-700 text-white">
        <div className="absolute inset-0 -z-10 opacity-60">
          <ExperiencePhoto kind="desert-footprints" title="" sizes="100vw" priority />
        </div>
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-brand-700 via-brand-700/60 to-transparent" />
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-24 md:pt-32">
          <h1 className="font-display text-5xl md:text-6xl">{title}</h1>
          {categoryName ? (
            <p className="mt-3 max-w-2xl text-lg text-white/80">
              {text(categoryName.description, locale)}
            </p>
          ) : null}
        </div>
      </section>
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 lg:grid-cols-[15rem_1fr]">
        <form
          className="h-fit space-y-4 rounded-3xl border border-sand-300 bg-surface p-5 shadow-card"
          action={`/${locale}/${category}`}
        >
          <h2 className="font-display text-2xl">{t('filters')}</h2>
          <label className="block text-sm font-semibold" htmlFor="city">
            {t('city')}
          </label>
          <select
            id="city"
            name="city"
            defaultValue={query.city ?? ''}
            className="h-11 w-full rounded-2xl border border-sand-300 px-3"
          >
            <option value="">{t('any')}</option>
            {cities.map((city) => (
              <option key={city.slug} value={city.slug}>
                {text(city.name, locale)}
              </option>
            ))}
          </select>
          <label className="block text-sm font-semibold" htmlFor="maxPrice">
            {t('price')}
          </label>
          <input
            id="maxPrice"
            name="maxPrice"
            type="number"
            min={0}
            step={1}
            defaultValue={query.maxPrice}
            className="h-11 w-full rounded-2xl border border-sand-300 px-3"
          />
          <>
            <label className="block text-sm font-semibold" htmlFor="duration">
              {t('duration')}
            </label>
            <select
              id="duration"
              name="duration"
              defaultValue={query.duration ?? ''}
              className="h-11 w-full rounded-2xl border border-sand-300 px-3"
            >
              <option value="">{t('any')}</option>
              <option value="short">{t('short')}</option>
              <option value="half">{t('half')}</option>
              <option value="full">{t('full')}</option>
            </select>
            <label className="block text-sm font-semibold" htmlFor="kind">
              {t('kind')}
            </label>
            <select
              id="kind"
              name="kind"
              defaultValue={query.kind ?? ''}
              className="h-11 w-full rounded-2xl border border-sand-300 px-3"
            >
              <option value="">{t('any')}</option>
              <option value="shared">{t('shared')}</option>
              <option value="private">{t('private')}</option>
              <option value="vip">{t('vip')}</option>
            </select>
          </>
          <label className="block text-sm font-semibold" htmlFor="sort">
            {t('sort')}
          </label>
          <select
            id="sort"
            name="sort"
            defaultValue={query.sort ?? 'recommended'}
            className="h-11 w-full rounded-2xl border border-sand-300 px-3"
          >
            <option value="recommended">{t('recommended')}</option>
            <option value="price_asc">{t('price_asc')}</option>
            <option value="price_desc">{t('price_desc')}</option>
            <option value="rating">{t('ratingSort')}</option>
            <option value="newest">{t('newest')}</option>
          </select>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="instant"
              value="true"
              defaultChecked={query.instant === 'true'}
            />
            {t('instant')}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="freeCancellation"
              value="true"
              defaultChecked={query.freeCancellation === 'true'}
            />
            {t('free')}
          </label>
          <button
            className="h-11 w-full rounded-full bg-brand-500 font-semibold text-white hover:bg-brand-700"
            type="submit"
          >
            {t('apply')}
          </button>
        </form>
        <div>
          <p className="text-sm text-ink-muted">
            {t('results', { count: live?.total ?? items.length })}
          </p>
          {items.length === 0 ? (
            <p className="mt-6 text-ink">{t('empty')}</p>
          ) : (
            <SafariSections items={items} locale={locale} currency={currency as CurrencyCode} />
          )}
        </div>
      </div>
    </div>
  );
}

/** Desert results grouped by trip type, with a chip row that jumps to each group. */
async function SafariSections({
  items,
  locale,
  currency,
}: {
  items: Card[];
  locale: string;
  currency: CurrencyCode;
}) {
  const t = await getTranslations('listing');
  const groups = SAFARI_SECTIONS.map((key) => ({
    key,
    items: items.filter((item) => item.safari?.section === key),
  })).filter((group) => group.items.length > 0);
  const other = items.filter(
    (item) => !item.safari || !SAFARI_SECTIONS.includes(item.safari.section),
  );
  return (
    <div className="mt-4">
      <nav aria-label={t('jump')} className="-mx-1 overflow-x-auto px-1 py-2">
        <ul className="flex gap-2 md:flex-wrap">
          {groups.map((group) => (
            <li key={group.key}>
              <a
                href={`#${group.key}`}
                className="block whitespace-nowrap rounded-full border border-sand-300 bg-surface px-4 py-1.5 text-sm font-medium text-ink transition hover:border-gold"
              >
                {t(`sections.${group.key}.title`)}
                <span className="ms-1.5 text-ink-muted">{group.items.length}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {groups.map((group) => (
        <section key={group.key} id={group.key} className="scroll-mt-28 pt-10">
          <h2 className="font-display text-3xl text-ink">{t(`sections.${group.key}.heading`)}</h2>
          <p className="mt-1 text-ink-muted">{t(`sections.${group.key}.intro`)}</p>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {group.items.map((item) => (
              <SafariCard key={item.slug} product={item} locale={locale} currency={currency} />
            ))}
          </div>
        </section>
      ))}
      {other.length ? (
        <section className="pt-10">
          <h2 className="font-display text-3xl text-ink">{t('more')}</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            {other.map((item) => (
              <ProductCard key={item.slug} product={item} locale={locale} currency={currency} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

/** Seed lookup so listing cards can show inclusions, the first pickup time and hotel pickup. */
const SEED_BY_SLUG = new Map(seedProducts.map((product) => [product.slug, product]));

/**
 * Hotel pickup is real only when the catalog lists a pickup zone that is not a "no pickup" note
 * (one product lists "No hotel pickup on this session."). Q22: change the rule here.
 */
function hasHotelPickup(zones: { en: string }[]): boolean {
  return zones.some((zone) => !/^no\b/i.test(zone.en.trim()));
}

/** Catalog card + seed details -> the serialisable entry the listing filters and cards use. */
function toEntry(card: Card): ListingEntry {
  const seed = SEED_BY_SLUG.get(card.slug);
  return {
    slug: card.slug,
    title: card.title,
    imageKey: card.imageKey,
    categorySlug: card.categorySlug,
    durationMinutes: card.durationMinutes,
    fromPriceMinor: card.fromPriceMinor,
    ratingAvg: card.ratingAvg,
    ratingCount: card.ratingCount,
    confirmationType: card.confirmationType,
    freeCancellation: card.freeCancellation,
    kinds: card.kinds,
    safari: card.safari ? { section: card.safari.section } : null,
    label: card.safari?.label,
    pickup: seed?.variants.flatMap((variant) => variant.slots)[0] ?? null,
    includes: seed?.inclusions.length ? seed.inclusions : (card.safari?.tags ?? []),
    // Only products known to the seed say anything about pickup; others leave it undefined.
    hotelPickup: seed ? hasHotelPickup(seed.pickupZones) : undefined,
  };
}

/** `?date=YYYY-MM-DD&pax=N` from the product page or a shared link. */
function tripFromQuery(query: Record<string, string | undefined>) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(query.date ?? '') ? (query.date as string) : '';
  const pax = Math.round(Number(query.pax));
  return { date, pax: pax >= 1 && pax <= 20 ? pax : 2 };
}

/** Desert safaris: peach band, filters, stacked cards (board: Category and CategoryMobile). */
async function DesertListing({
  locale,
  query,
}: {
  locale: string;
  query: Record<string, string | undefined>;
}) {
  const currency = (await currentCurrency()) as CurrencyCode;
  const live = await apiGet<{ items: Card[]; total: number }>(
    `/v1/catalog/products?${new URLSearchParams({ category: DESERT_CATEGORY, pageSize: '60' })}`,
  );
  const cards =
    live?.items ?? sampleCards().filter((item) => item.categorySlug === DESERT_CATEGORY);
  const entries = cards.map(toEntry);
  const name = sampleCategories().find((item) => item.slug === DESERT_CATEGORY);
  const trip = tripFromQuery(query);
  const lowest = entries.length ? Math.min(...entries.map((entry) => entry.fromPriceMinor)) : 0;
  return (
    <ListingProvider entries={entries} initialDate={trip.date} initialPax={trip.pax}>
      <ListingHeader
        title={name ? text(name.name, locale) : DESERT_CATEGORY}
        lowestPriceMinor={lowest || undefined}
        currency={currency}
        locale={locale}
      >
        <ListingChips />
      </ListingHeader>
      <div className="mx-auto max-w-[1320px] px-5 pb-16 pt-4 sm:px-10 lg:pt-10">
        <ListingToolbar currency={currency} />
        <div className="mt-4 lg:mt-0 lg:grid lg:grid-cols-[272px_minmax(0,1fr)] lg:items-start lg:gap-10">
          <ListingSidebar currency={currency} />
          <ListingResults currency={currency} />
        </div>
      </div>
      <CompareTable entries={entries} locale={locale} currency={currency} />
      <SafariGuide />
    </ListingProvider>
  );
}
