import { ArrowRight, MessageCircle } from 'lucide-react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import {
  WHY_US_BODY_KEY,
  WHY_US_CARD_ORDER,
  WHY_US_HERO_PHOTO,
  WHY_US_SAFETY_CLAIMS,
  WHY_US_TABS,
  type WhyUsTab,
  type WhyUsTopic,
} from '@/content/pages/why-us';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { photoSrc } from '@/lib/media';
import { WhatsAppLink } from './site-settings';
import { WhyUsSafety } from './why-us-safety';
import { Button } from './ui/button';

const tabHref = (tab: WhyUsTab) => (tab === 'trade' ? '/trade' : `/why-us/${tab}`);
const tabLabelKey = (tab: WhyUsTab) =>
  ({
    safety: 'safety',
    culture: 'culture',
    nature: 'nature',
    'how-we-book': 'howWeBook',
    trade: 'trade',
  })[tab] as 'safety';

const firstSentence = (text: string) => {
  const end = text.search(/[.。]\s/);
  return end > 0 ? text.slice(0, end + 1) : text;
};

/** Hero photo with its badge. Phones: a 240px photo with the badge on it; desktop: 4:3 with the badge on the lower edge. */
function HeroPhoto({ badge, mobile = false }: { badge: ReactNode; mobile?: boolean }) {
  return (
    <>
      <div
        className={cn(
          'relative overflow-hidden rounded-3xl bg-stone',
          mobile ? 'h-60' : 'aspect-[4/3]',
        )}
      >
        <Image
          src={photoSrc(WHY_US_HERO_PHOTO)}
          alt=""
          fill
          priority={!mobile}
          sizes={mobile ? '100vw' : '(min-width: 1024px) 600px, 100vw'}
          className="object-cover"
        />
      </div>
      <div
        className={cn(
          'absolute rounded-2xl bg-surface p-3 shadow-card ring-1 ring-line',
          mobile ? 'bottom-3 start-3' : 'bottom-0 start-6 translate-y-1/2 p-4',
        )}
      >
        {badge}
      </div>
    </>
  );
}

/**
 * Shell shared by every Why us topic: peach hero band (breadcrumb, tabs, title, buttons), the
 * topic's own sections as `children`, and the "More about how we work" cards. Only Safety is
 * designed on the boards; the other topics show their existing text in one prose section.
 */
export function WhyUsShell({
  topic,
  hasWhatsApp,
  dtcm,
  supportHours,
}: {
  /** As saved in the admin, in the page's language; null while not filled in. */
  supportHours: string | null;
  /** The tourism licence number, or null while the owner has not filled it in. */
  dtcm: string | null;
  topic: WhyUsTopic;
  /** False when no WhatsApp number is set: the WhatsApp buttons are then left out. */
  hasWhatsApp: boolean;
}) {
  const t = useTranslations('whyUs');
  const why = useTranslations('why');
  const locale = useLocale();
  const isSafety = topic === 'safety';
  const pick = (value: { en: string; ar: string }) => (locale === 'ar' ? value.ar : value.en);
  const title = t(`tabs.${tabLabelKey(topic)}`);
  const badge = (
    <>
      <p className="text-sm font-extrabold text-ink">{t('licensed')}</p>
      {dtcm ? (
        <p className="mt-0.5 text-[13px] text-ink-muted">
          {t('licenceNo')}{' '}
          <span dir="ltr" className="font-semibold text-ink">
            {dtcm}
          </span>
        </p>
      ) : null}
    </>
  );
  return (
    <>
      <section className="border-b border-line bg-peach/60">
        <div className="mx-auto max-w-[1320px] px-5 pb-10 pt-6 sm:px-10 lg:pb-16 lg:pt-10">
          <nav aria-label={t('breadcrumb')}>
            <ol className="flex flex-wrap items-center gap-2 text-[12.5px] font-medium text-ink-muted lg:text-[13px]">
              <li>
                <Link
                  href="/"
                  className="inline-flex min-h-11 min-w-11 items-center hover:underline"
                >
                  {t('home')}
                </Link>
              </li>
              <li aria-hidden>/</li>
              <li>
                <Link
                  href="/why-us/safety"
                  className="inline-flex min-h-11 min-w-11 items-center hover:underline"
                >
                  {t('crumb')}
                </Link>
              </li>
              <li aria-hidden>/</li>
              <li aria-current="page" className="text-ink">
                {title}
              </li>
            </ol>
          </nav>

          <nav aria-label={t('topics')} className="mt-3">
            <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 pt-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
              {WHY_US_TABS.map((tab) => (
                <li key={tab} className="shrink-0">
                  <Link
                    href={tabHref(tab)}
                    aria-current={tab === topic ? 'page' : undefined}
                    className={cn(
                      'inline-flex min-h-11 items-center rounded-full px-5 text-sm font-bold whitespace-nowrap ring-1 transition-colors',
                      tab === topic
                        ? 'bg-ink text-surface ring-ink'
                        : 'bg-surface text-ink ring-line-strong hover:bg-stone',
                    )}
                  >
                    {t(`tabs.${tabLabelKey(tab)}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div
            className={cn(
              'mt-8 grid gap-8 lg:mt-12',
              isSafety && 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-16',
            )}
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.1em] text-terracotta-deep rtl:tracking-normal">
                {t('kicker', { topic: title })}
              </p>
              <h1 className="mt-3 max-w-[640px] text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink [text-wrap:balance] lg:text-[52px] lg:leading-[1.06]">
                {isSafety ? t('safetyH1') : title}
              </h1>
              {isSafety ? (
                <>
                  <p
                    data-placeholder
                    className="mt-4 max-w-[520px] text-[15px] leading-relaxed text-ink-muted lg:text-lg lg:leading-[1.65]"
                  >
                    <span className="lg:hidden">
                      {firstSentence(pick(WHY_US_SAFETY_CLAIMS.lead))}
                    </span>
                    <span className="hidden lg:inline">{pick(WHY_US_SAFETY_CLAIMS.lead)}</span>
                  </p>
                  {/* Phones: the photo sits inside the hero right after the lead, as on the board. */}
                  <div className="relative mt-6 lg:hidden">
                    <HeroPhoto badge={badge} mobile />
                  </div>
                </>
              ) : null}
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Button asChild className="h-12 sm:h-14">
                  <Link href="/desert-safaris">
                    {t('book')}
                    <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                  </Link>
                </Button>
                {hasWhatsApp ? (
                  <Button asChild variant="whatsapp" className="h-12 sm:h-14">
                    <WhatsAppLink>
                      <MessageCircle className="h-5 w-5" aria-hidden />
                      {t('ask')}
                    </WhatsAppLink>
                  </Button>
                ) : null}
              </div>
            </div>
            {isSafety ? (
              <div className="relative hidden lg:block">
                <HeroPhoto badge={badge} />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {isSafety ? (
        <WhyUsSafety dtcm={dtcm} supportHours={supportHours} />
      ) : (
        <section className="mx-auto max-w-[1320px] px-5 py-12 sm:px-10 lg:py-16">
          <p className="max-w-[75ch] text-lg leading-[1.75] text-ink">
            {why(WHY_US_BODY_KEY[topic])}
          </p>
        </section>
      )}

      <section aria-labelledby="why-more" className="bg-stone py-12 lg:py-20">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-10">
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-terracotta-deep rtl:tracking-normal">
            {t('moreKicker')}
          </p>
          <h2 id="why-more" className="mt-2 text-2xl font-extrabold text-ink lg:text-[32px]">
            {t('moreTitle')}
          </h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_US_CARD_ORDER.filter((tab) => tab !== topic).map((tab) => (
              <li key={tab}>
                <Link
                  href={tabHref(tab)}
                  className="flex h-full min-h-11 flex-col rounded-3xl bg-surface p-6 shadow-card ring-1 ring-line transition-shadow hover:bg-ivory"
                >
                  <span className="text-lg font-extrabold text-ink">
                    {t(`tabs.${tabLabelKey(tab)}`)}
                  </span>
                  <span className="mt-2 text-[15px] leading-relaxed text-ink-muted">
                    {firstSentence(
                      tab === 'trade' ? why('partnersBody') : why(WHY_US_BODY_KEY[tab]),
                    )}
                  </span>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-bold text-terracotta-deep">
                    {t('readMore')}
                    <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
