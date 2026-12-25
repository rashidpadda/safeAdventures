import { ArrowRight, Briefcase, Building2, Check, Hotel, MessageCircle } from 'lucide-react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { TRADE_CLAIMS, TRADE_HERO_PHOTO, TRADE_LOGIN_ENABLED } from '@/content/pages/trade';
import { Link } from '@/i18n/routing';
import { photoSrc } from '@/lib/media';
import { hasToken, withoutTokenSentences } from '@/lib/placeholders';
import { TradeForm } from './message-form';
import { WhatsAppLink } from './site-settings';
import { Button } from './ui/button';

const AUDIENCE_ICONS = { hotel: Hotel, agent: Briefcase, company: Building2 } as const;

function Heading({ id, kicker, title }: { id: string; kicker: string; title: string }) {
  return (
    <>
      <p className="text-xs font-bold uppercase tracking-[0.1em] text-terracotta-deep rtl:tracking-normal">
        {kicker}
      </p>
      <h2 id={id} className="mt-2 text-2xl font-extrabold leading-tight text-ink lg:text-[36px]">
        {title}
      </h2>
    </>
  );
}

/**
 * /trade: hero, who it is for, how it works, and the application with its side cards. All figures,
 * rates, promises and unbuilt benefits come from `TRADE_CLAIMS` and carry `data-placeholder`.
 * Figures, and sentences holding one, are left out while they are still bracket tokens.
 * The partner log-in entry points exist only while `TRADE_LOGIN_ENABLED`.
 */
export function TradeLanding({ hasWhatsApp }: { hasWhatsApp: boolean }) {
  const t = useTranslations('tradePage');
  const locale = useLocale();
  const pick = (value: { en: string; ar: string }) => (locale === 'ar' ? value.ar : value.en);
  const claims = TRADE_CLAIMS;
  const real = (value: { en: string; ar: string }) => withoutTokenSentences(pick(value));
  const stats = claims.stats.filter((stat) => !hasToken(stat.value));
  return (
    <>
      <section className="border-b border-line bg-peach/60">
        <div className="mx-auto grid max-w-[1320px] gap-8 px-5 pb-12 pt-8 sm:px-10 lg:grid-cols-2 lg:items-center lg:gap-16 lg:pb-16 lg:pt-14">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-terracotta-deep rtl:tracking-normal">
              {t('kicker')}
            </p>
            <h1 className="mt-3 text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink [text-wrap:balance] lg:text-[52px] lg:leading-[1.06]">
              {t('h1')}
            </h1>
            <p
              data-placeholder
              className="mt-4 max-w-[520px] text-[15px] leading-relaxed text-ink-muted lg:text-lg lg:leading-[1.65]"
            >
              {pick(claims.lead)}
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button asChild className="h-12 sm:h-14">
                <a href="#apply">
                  {t('apply')}
                  <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                </a>
              </Button>
              {TRADE_LOGIN_ENABLED ? (
                <Button
                  asChild
                  variant="ghost"
                  className="h-12 bg-surface text-ink hover:bg-stone sm:h-14"
                >
                  <Link href="/trade/login">{t('login')}</Link>
                </Button>
              ) : null}
            </div>
            {stats.length ? (
              <dl className="mt-8 grid gap-3 border-t border-line-strong pt-6 min-[360px]:grid-cols-3 lg:gap-6">
                {stats.map((stat) => (
                  <div key={stat.value} className="flex flex-col-reverse justify-end">
                    <dt className="mt-1 text-[12.5px] leading-snug text-ink-muted lg:text-sm">
                      {pick(stat.label)}
                    </dt>
                    <dd className="text-[13px] font-extrabold leading-tight text-ink [overflow-wrap:normal] sm:text-lg lg:text-xl">
                      {stat.value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
          <div className="relative">
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-stone">
              <Image
                src={photoSrc(TRADE_HERO_PHOTO)}
                alt=""
                fill
                priority
                sizes="(min-width: 1024px) 600px, 100vw"
                className="object-cover"
              />
            </div>
            <div className="mt-4 rounded-2xl bg-surface p-4 shadow-card ring-1 ring-line lg:absolute lg:-bottom-6 lg:start-6 lg:mt-0">
              <p className="text-sm font-extrabold text-ink">{t('licensed')}</p>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="trade-who"
        className="mx-auto max-w-[1320px] px-5 py-14 sm:px-10 lg:py-24"
      >
        <Heading id="trade-who" kicker={t('whoKicker')} title={t('whoTitle')} />
        <ul className="mt-8 grid gap-4 md:grid-cols-3 lg:gap-6">
          {claims.audiences.map((audience) => {
            const Icon = AUDIENCE_ICONS[audience.icon];
            return (
              <li
                key={audience.icon}
                data-placeholder
                className="rounded-3xl bg-surface p-6 shadow-card ring-1 ring-line"
              >
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-peach text-terracotta-deep">
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
                <h3 className="mt-4 text-lg font-extrabold text-ink">{pick(audience.title)}</h3>
                {real(audience.text) ? (
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
                    {real(audience.text)}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="trade-how" className="bg-stone py-14 lg:py-24">
        <div className="mx-auto grid max-w-[1320px] gap-8 px-5 sm:px-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <Heading id="trade-how" kicker={t('howKicker')} title={t('howTitle')} />
            <ol className="mt-8 grid gap-5">
              {claims.steps.map((step, i) => (
                <li key={step.title.en} className="flex items-start gap-4">
                  <span
                    aria-hidden
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-sm font-extrabold text-surface"
                  >
                    {i + 1}
                  </span>
                  <div data-placeholder={i === 1 ? '' : undefined}>
                    <h3 className="text-base font-extrabold text-ink">{pick(step.title)}</h3>
                    {real(step.text) ? (
                      <p className="mt-1 text-[15px] leading-relaxed text-ink-muted">
                        {real(step.text)}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="self-start rounded-3xl bg-peach p-6 lg:p-8">
            <h3 className="text-lg font-extrabold text-ink">{t('getsTitle')}</h3>
            <ul className="mt-4 grid gap-3">
              {claims.partnerGets.map((item) => (
                <li
                  key={item.text.en}
                  data-placeholder={item.fact ? undefined : ''}
                  className="flex items-start gap-3 text-[15px] leading-snug text-ink"
                >
                  <Check className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden />
                  {pick(item.text)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section
        id="apply"
        aria-labelledby="trade-apply"
        className="mx-auto max-w-[1320px] scroll-mt-24 px-5 py-14 sm:px-10 lg:py-24"
      >
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
          <div className="min-w-0">
            <Heading id="trade-apply" kicker={t('applyKicker')} title={t('applyTitle')} />
            <p data-placeholder className="mt-3 text-[15px] leading-relaxed text-ink-muted">
              {pick(claims.applyNote)}
            </p>
            <TradeForm replyNote={real(claims.replyNote)} />
          </div>
          <div className="space-y-4 lg:pt-24">
            {hasWhatsApp ? (
              <div className="rounded-3xl bg-ink p-6 text-surface">
                <h3 className="text-lg font-extrabold">{t('questionsTitle')}</h3>
                {real(claims.whatsappHours) ? (
                  <p data-placeholder className="mt-2 text-[15px] leading-relaxed text-surface/80">
                    {real(claims.whatsappHours)}
                  </p>
                ) : null}
                <Button asChild variant="whatsapp" className="mt-4 h-12 w-full">
                  <WhatsAppLink>
                    <MessageCircle className="h-5 w-5" aria-hidden />
                    {t('questionsCta')}
                  </WhatsAppLink>
                </Button>
              </div>
            ) : null}
            {TRADE_LOGIN_ENABLED ? (
              <div className="rounded-3xl bg-surface p-6 shadow-card ring-1 ring-line">
                <h3 className="text-lg font-extrabold text-ink">{t('partnerTitle')}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
                  {t('partnerText')}
                </p>
                <Button
                  asChild
                  variant="ghost"
                  className="mt-4 h-12 w-full bg-stone text-ink hover:bg-line"
                >
                  <Link href="/trade/login">{t('login')}</Link>
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </>
  );
}
