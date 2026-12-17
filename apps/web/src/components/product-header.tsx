import {
  CalendarCheck,
  CarFront,
  Check,
  ChevronRight,
  Clock3,
  Languages,
  Star,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { cancellationLabel } from '@/lib/cancellation-label';
import type { Detail } from '@/lib/catalog';
import { text } from '@/lib/locale';
import { SaveWish } from './save-wish';

/** Language names in the visitor's language ("English · Arabic"); unknown codes fall back to the code. */
function languageNames(codes: readonly string[], locale: string): string {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames([locale], { type: 'language' });
  } catch {
    names = null;
  }
  return codes.map((code) => names?.of(code) ?? code.toUpperCase()).join(' · ');
}

/** Earliest pickup time over all options ("14:30"), or null when the catalog has none. */
function firstPickup(product: Detail): string | null {
  const slots = product.variants.flatMap((variant) => variant.slots).sort();
  return slots[0] ?? null;
}

/**
 * Top of the product page: breadcrumb (desktop) or back link (phones), badges, H1, summary,
 * rating, Save (desktop; phones have the heart on the photo) and the facts row. Everything comes
 * from the product; the rating line shows only when there are ratings.
 */
export function ProductHeader({
  product,
  locale,
  gallery,
}: {
  product: Detail;
  locale: string;
  /** The photos: placed under the title on desktop and right under the back link on phones. */
  gallery: React.ReactNode;
}) {
  const t = useTranslations('product.header');
  const label = useTranslations('product.cancellationLabel');
  const title = text(product.title, locale);
  const category = text(product.categoryName, locale);
  const policy = cancellationLabel(product.cancellation);
  const policyShort = cancellationLabel(product.cancellation, true);
  const pickup = firstPickup(product);
  const hours = Math.max(1, Math.round(product.durationMinutes / 60));
  const facts: { key: string; icon: typeof Clock3; label: string; value: React.ReactNode }[] = [];
  if (pickup) {
    facts.push({
      key: 'pickup',
      icon: CarFront,
      label: t('pickup'),
      value: t('pickupFrom', { time: pickup }),
    });
  }
  facts.push({
    key: 'duration',
    icon: Clock3,
    label: t('duration'),
    value: t('durationAbout', { hours }),
  });
  if (product.languages.length) {
    facts.push({
      key: 'guides',
      icon: Languages,
      label: t('guides'),
      value: languageNames(product.languages, locale),
    });
  }
  facts.push({
    key: 'cancellation',
    icon: CalendarCheck,
    label: t('cancellation'),
    value: (
      <>
        <span className="hidden lg:inline">{label(policy.key, policy.values)}</span>
        <span className="lg:hidden">{label(policyShort.key, policyShort.values)}</span>
      </>
    ),
  });
  const badge =
    'inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-bold uppercase leading-none tracking-[0.06em] rtl:tracking-normal';

  return (
    <header className="flex flex-col">
      <nav aria-label={t('breadcrumb')} className="order-1 hidden lg:block">
        <ol className="flex items-center gap-2 text-[13px] font-medium text-ink-muted">
          <li>
            <Link
              href="/"
              className="inline-flex min-h-11 min-w-11 items-center hover:underline xl:min-h-0 xl:min-w-0"
            >
              {t('home')}
            </Link>
          </li>
          <li aria-hidden className="rtl:-scale-x-100">
            <ChevronRight className="h-3.5 w-3.5" />
          </li>
          <li>
            <Link
              href={`/${product.categorySlug}`}
              className="inline-flex min-h-11 items-center hover:underline xl:min-h-0"
            >
              {category}
            </Link>
          </li>
          <li aria-hidden className="rtl:-scale-x-100">
            <ChevronRight className="h-3.5 w-3.5" />
          </li>
          <li aria-current="page" className="text-ink">
            {title}
          </li>
        </ol>
      </nav>
      <Link
        href={`/${product.categorySlug}`}
        className="order-1 inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-ink lg:hidden"
      >
        <ChevronRight className="h-4 w-4 rotate-180 rtl:rotate-0" aria-hidden />
        {category}
      </Link>

      <div className="order-3 mt-5 lg:order-2 lg:mt-6">
        {/* badges */}
        <ul className="flex flex-wrap gap-2">
          <li className={`${badge} bg-peach text-terracotta-deep`}>
            {text(product.categoryName, locale)}
          </li>
          {policy.free ? (
            <li className={`${badge} bg-success/10 text-success`}>
              <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
              {t('freeCancellation')}
            </li>
          ) : null}
          {product.confirmationType === 'instant' ? (
            <li className={`${badge} hidden bg-stone text-ink lg:inline-flex`}>
              {t('instantConfirmation')}
            </li>
          ) : null}
        </ul>
      </div>

      <div className="order-4 mt-4 flex flex-col gap-4 lg:order-3 lg:mt-5 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <div className="min-w-0 max-w-[760px]">
          <h1 className="text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink [text-wrap:balance] lg:text-[48px] lg:leading-[1.08]">
            {title}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-muted lg:mt-[18px] lg:text-lg lg:leading-[1.7]">
            {text(product.summary, locale)}
          </p>
          {product.ratingCount > 0 ? (
            <p className="mt-3 flex items-center gap-2 text-sm font-medium text-ink lg:hidden">
              <Star className="h-4 w-4 fill-amber text-amber" aria-hidden />
              {t('rating', { avg: product.ratingAvg.toFixed(1), count: product.ratingCount })}
            </p>
          ) : null}
        </div>
        <div className="hidden shrink-0 items-center gap-3.5 lg:flex">
          {product.ratingCount > 0 ? (
            <p className="flex items-center gap-2 text-sm font-medium text-ink">
              <Star className="h-4 w-4 fill-amber text-amber" aria-hidden />
              {t('rating', { avg: product.ratingAvg.toFixed(1), count: product.ratingCount })}
            </p>
          ) : null}
          <SaveWish slug={product.slug} />
        </div>
      </div>

      <div className="order-2 mt-2 lg:order-4 lg:mt-11">{gallery}</div>

      <dl className="order-5 mt-6 grid grid-cols-2 gap-3 lg:mt-7 lg:grid-cols-[repeat(auto-fit,minmax(0,1fr))] lg:gap-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-line-strong lg:bg-surface/60">
        {facts.map((fact) => {
          const Icon = fact.icon;
          return (
            <div
              key={fact.key}
              className="flex flex-col items-start gap-2.5 rounded-2xl bg-surface p-4 shadow-card lg:flex-row lg:items-center lg:gap-4 lg:rounded-none lg:bg-transparent lg:px-7 lg:py-6 lg:shadow-none lg:[&:not(:last-child)]:border-e lg:[&:not(:last-child)]:border-line-strong"
            >
              <Icon className="h-6 w-6 shrink-0 text-teal" strokeWidth={1.5} aria-hidden />
              <div className="min-w-0">
                <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted rtl:tracking-normal">
                  {fact.label}
                </dt>
                <dd className="mt-1.5 text-[15px] font-semibold leading-snug text-ink">
                  {fact.value}
                </dd>
              </div>
            </div>
          );
        })}
      </dl>
    </header>
  );
}
