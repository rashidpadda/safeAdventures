import type { CurrencyCode } from '@safeadventures/shared';
import { Check, Minus, Plus, Sparkles } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { Detail } from '@/lib/catalog';
import { PRODUCT_EXTRA_PHOTOS } from '@/content/desert';
import { text } from '@/lib/locale';
import { BookingWidget } from './booking-widget';
import { ProductCard } from './product-card';
import { ProductGallery } from './product-gallery';
import { ProductHeader } from './product-header';
import { ProductSection } from './product-section';
import { ProductTabs, type ProductTab } from './product-tabs';

/** Good to know rows: native details, so they work without JavaScript; summaries are 56px. */
function KnowRow({
  title,
  open,
  children,
}: {
  title: string;
  open?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details open={open} className="group border-t border-line last:border-b">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-start text-base font-bold leading-snug text-ink [&::-webkit-details-marker]:hidden">
        {title}
        <Plus
          className="h-5 w-5 shrink-0 text-terracotta transition-transform group-open:rotate-45"
          aria-hidden
        />
      </summary>
      <div className="pb-5 text-[15px] leading-relaxed text-ink-muted">{children}</div>
    </details>
  );
}

function TextList({ items, locale }: { items: Detail['highlights']; locale: string }) {
  return (
    <ul className="grid gap-2.5">
      {items.map((item) => (
        <li key={item.en} className="flex gap-2.5">
          <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink-muted" />
          {text(item, locale)}
        </li>
      ))}
    </ul>
  );
}

export async function ProductView({
  product,
  locale,
  currency,
}: {
  product: Detail;
  locale: string;
  currency: CurrencyCode;
}) {
  const t = await getTranslations('product');
  const tabs = await getTranslations('product.tabs');
  const book = await getTranslations('booking');
  const title = text(product.title, locale);
  const hasRelated = product.related.length > 0;
  const photos = [product.imageKey, ...(PRODUCT_EXTRA_PHOTOS[product.slug] ?? [])];
  const desktopTabs: ProductTab[] = [
    { id: 'overview', label: tabs('overview') },
    { id: 'itinerary', label: tabs('itinerary') },
    { id: 'included', label: tabs('included') },
    { id: 'know', label: tabs('know') },
    ...(hasRelated ? [{ id: 'related', label: tabs('related') }] : []),
  ];
  const phoneTabs: ProductTab[] = [
    { id: 'overview', label: tabs('overview') },
    { id: 'itinerary', label: tabs('itinerary') },
    { id: 'included', label: tabs('includedShort') },
    { id: 'know', label: tabs('know') },
  ];
  return (
    <div className="mx-auto max-w-[1320px] px-5 pb-28 pt-3 sm:px-10 lg:pb-24 lg:pt-10">
      <ProductHeader
        product={product}
        locale={locale}
        gallery={<ProductGallery images={photos} title={title} slug={product.slug} />}
      />
      <div className="mt-6 grid gap-10 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start lg:gap-20">
        <div className="min-w-0">
          <div className="hidden lg:block">
            <ProductTabs tabs={desktopTabs} label={t('onThisPage')} />
          </div>
          <div className="lg:hidden">
            <ProductTabs tabs={phoneTabs} label={t('onThisPage')} />
          </div>

          <ProductSection id="overview" title={tabs('overview')} className="lg:pt-10">
            <p className="mt-5 text-base leading-[1.75] text-ink/80">
              {text(product.description, locale)}
            </p>
            {product.highlights.length ? (
              <ul className="mt-8 grid gap-3 lg:grid-cols-3 lg:gap-4">
                {product.highlights.map((item) => (
                  <li
                    key={item.en}
                    className="flex items-start gap-4 rounded-2xl bg-surface p-5 shadow-card lg:flex-col lg:p-6"
                  >
                    <Sparkles
                      className="h-6 w-6 shrink-0 text-teal"
                      strokeWidth={1.5}
                      aria-hidden
                    />
                    <span className="text-[15px] font-medium leading-relaxed text-ink">
                      {text(item, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </ProductSection>

          {product.itinerary.length ? (
            <ProductSection id="itinerary" title={tabs('itinerary')}>
              <ol className="mt-8 grid gap-0">
                {product.itinerary.map((step, index) => (
                  <li key={step.title.en} className="relative flex gap-5 pb-8 last:pb-0">
                    {index < product.itinerary.length - 1 ? (
                      <span
                        aria-hidden
                        className="absolute bottom-0 start-[7px] top-5 w-0.5 bg-line-strong"
                      />
                    ) : null}
                    <span
                      aria-hidden
                      className="relative z-10 mt-1.5 h-4 w-4 shrink-0 rounded-full bg-teal ring-4 ring-background"
                    />
                    <div className="min-w-0">
                      <p className="text-base font-bold text-ink">{text(step.title, locale)}</p>
                      <p className="mt-1 text-[15px] leading-relaxed text-ink-muted">
                        {text(step.body, locale)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </ProductSection>
          ) : null}

          <ProductSection id="included" title={tabs('included')}>
            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl bg-surface p-6 shadow-card">
                <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-ink-muted rtl:tracking-normal">
                  {t('included')}
                </h3>
                <ul className="mt-4 grid gap-3">
                  {product.inclusions.map((item) => (
                    <li key={item.en} className="flex gap-3 text-[15px] leading-snug text-ink">
                      <Check
                        className="mt-0.5 h-[18px] w-[18px] shrink-0 text-success"
                        aria-hidden
                      />
                      {text(item, locale)}
                    </li>
                  ))}
                </ul>
              </div>
              {product.exclusions.length ? (
                <div className="rounded-2xl bg-stone p-6">
                  <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-ink-muted rtl:tracking-normal">
                    {t('excluded')}
                  </h3>
                  <ul className="mt-4 grid gap-3">
                    {product.exclusions.map((item) => (
                      <li
                        key={item.en}
                        className="flex gap-3 text-[15px] leading-snug text-ink-muted"
                      >
                        <Minus className="mt-0.5 h-[18px] w-[18px] shrink-0" aria-hidden />
                        {text(item, locale)}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </ProductSection>

          <ProductSection id="know" title={tabs('know')}>
            <div className="mt-6">
              {product.importantInfo.length ? (
                <KnowRow title={t('important')} open>
                  <TextList items={product.importantInfo} locale={locale} />
                </KnowRow>
              ) : null}
              {product.whatToBring.length ? (
                <KnowRow title={t('bring')}>
                  <TextList items={product.whatToBring} locale={locale} />
                </KnowRow>
              ) : null}
              <KnowRow title={t('meeting')}>
                <p>{text(product.meetingPoint.text, locale)}</p>
                {product.pickupZones.length ? (
                  <div className="mt-3">
                    <TextList items={product.pickupZones} locale={locale} />
                  </div>
                ) : null}
                <iframe
                  title={t('map')}
                  loading="lazy"
                  className="mt-4 h-64 w-full rounded-2xl border border-line"
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${product.meetingPoint.lng - 0.04}%2C${product.meetingPoint.lat - 0.03}%2C${product.meetingPoint.lng + 0.04}%2C${product.meetingPoint.lat + 0.03}&layer=mapnik&marker=${product.meetingPoint.lat}%2C${product.meetingPoint.lng}`}
                />
                <a
                  className="mt-2 inline-flex min-h-11 items-center font-semibold text-terracotta-deep underline"
                  href={`https://www.openstreetmap.org/?mlat=${product.meetingPoint.lat}&mlon=${product.meetingPoint.lng}`}
                >
                  {t('openMap')}
                </a>
              </KnowRow>
              {product.safetyStandards.length ? (
                <KnowRow title={t('safety')}>
                  <TextList items={product.safetyStandards} locale={locale} />
                </KnowRow>
              ) : null}
              <KnowRow title={t('cancellation')}>
                <p>{text(product.cancellation.summary, locale)}</p>
              </KnowRow>
              {product.faqs.map((faq) => (
                <KnowRow key={faq.q.en} title={text(faq.q, locale)}>
                  <p>{text(faq.a, locale)}</p>
                </KnowRow>
              ))}
            </div>
          </ProductSection>
        </div>
        <div className="lg:sticky lg:top-[calc(var(--header-h)+16px)] lg:self-start">
          <BookingWidget product={product} currency={currency} />
        </div>
      </div>
      {hasRelated ? (
        <section id="related" aria-labelledby="related-title" className="mt-16 scroll-mt-32">
          <h2
            id="related-title"
            className="text-[26px] font-extrabold tracking-tight text-ink lg:text-4xl"
          >
            {t('related')}
          </h2>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {product.related.map((item) => (
              <ProductCard key={item.slug} product={item} locale={locale} currency={currency} />
            ))}
          </div>
        </section>
      ) : null}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface p-3 lg:hidden">
        <button
          form="booking-form"
          className="h-12 w-full rounded-full bg-terracotta font-bold text-white"
          type="submit"
        >
          {book('add')}
        </button>
      </div>
    </div>
  );
}
