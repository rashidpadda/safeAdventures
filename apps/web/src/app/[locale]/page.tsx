import {
  BadgeCheck,
  CalendarCheck,
  Clock3,
  CarFront,
  CreditCard,
  Headset,
  KeyRound,
  MessageCircle,
  Plane,
  PlaneLanding,
  ShieldCheck,
  Sparkles,
  Tag,
  UserCheck,
} from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CarCard } from '@/components/car-card';
import { ExperiencePhoto } from '@/components/experience-photo';
import { Hero, type ServiceChoice } from '@/components/hero';
import { NewsletterForm } from '@/components/newsletter-form';
import { Price } from '@/components/price';
import { ProductCard } from '@/components/product-card';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { apiGet, sampleCards, sampleCategories, type Card } from '@/lib/catalog';
import { getSiteSettings, pick } from '@/lib/site';
import { WhatsAppLink } from '@/components/site-settings';
import { currentCurrency } from '@/lib/currency';
import { WelcomeChooser, type WelcomeOption } from '@/components/welcome-chooser';

/** Featured cards. If the API cannot be reached, the built-in catalog keeps the page complete. */
async function featured(group: 'desert' | 'chauffeur'): Promise<{ items: Card[] }> {
  const live = await apiGet<{ items: Card[] }>(
    `/v1/catalog/products?featured=${group}&pageSize=40`,
  );
  return { items: live?.items ?? sampleCards().filter((item) => item.featuredGroup === group) };
}

async function airportCars(): Promise<Card[]> {
  const live = await apiGet<{ items: Card[] }>(
    '/v1/catalog/products?category=airport-transfers&pageSize=12',
  );
  return live?.items ?? sampleCards().filter((item) => item.categorySlug === 'airport-transfers');
}

const minPrice = (items: Card[]) =>
  items.length ? Math.min(...items.map((item) => item.fromPriceMinor)) : 0;

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const currency = await currentCurrency();
  const hero = await getTranslations('hero');
  const [desert, chauffeur, airport, settings, categories] = await Promise.all([
    featured('desert'),
    featured('chauffeur'),
    airportCars(),
    getSiteSettings(),
    apiGet<{ slug: string }[]>('/v1/catalog/categories'),
  ]);
  // A service switched off in the admin drops out of the hero and its home sections.
  const enabled = new Set((categories ?? sampleCategories()).map((item) => item.slug));
  const on = settings.sections;
  const showDesert = enabled.has('desert-safaris');
  const showCars = enabled.has('car-with-driver');
  const showAirport = enabled.has('airport-transfers') && airport.length > 0;
  const choices: ServiceChoice[] = [
    ...(showDesert ? [{ slug: 'desert-safaris' as const, fromMinor: minPrice(desert.items) }] : []),
    ...(showCars
      ? [{ slug: 'car-with-driver' as const, fromMinor: minPrice(chauffeur.items) }]
      : []),
    ...(showAirport ? [{ slug: 'airport-transfers' as const, fromMinor: minPrice(airport) }] : []),
  ];
  const vehicles = chauffeur.items.filter((item) => item.vehicle);
  const driverOnly = chauffeur.items.find((item) => !item.vehicle);
  const welcome: WelcomeOption[] = [
    ...(showDesert
      ? [{ key: 'safari' as const, href: '/desert-safaris', fromMinor: minPrice(desert.items) }]
      : []),
    ...(showCars
      ? [{ key: 'car' as const, href: '/car-with-driver', fromMinor: minPrice(vehicles) }]
      : []),
    ...(showAirport
      ? [{ key: 'airport' as const, href: '/airport-transfers', fromMinor: minPrice(airport) }]
      : []),
    ...(showCars && driverOnly
      ? [
          {
            key: 'driver' as const,
            href: `/car-with-driver/${driverOnly.slug}`,
            fromMinor: driverOnly.fromPriceMinor,
          },
        ]
      : []),
  ];

  const stats = [
    { icon: ShieldCheck, value: t('stat1Value'), label: t('stat1') },
    { icon: Headset, value: t('stat2Value'), label: t('stat2') },
    { icon: Tag, value: t('stat3Value'), label: t('stat3') },
    { icon: CalendarCheck, value: t('stat4Value'), label: t('stat4') },
  ];
  const why = [
    { icon: UserCheck, title: t('why1'), body: t('why1Body') },
    { icon: ShieldCheck, title: t('why2'), body: t('why2Body') },
    { icon: Tag, title: t('why3'), body: t('why3Body') },
    { icon: Plane, title: t('why4'), body: t('why4Body') },
    { icon: CreditCard, title: t('why5'), body: t('why5Body') },
    { icon: Sparkles, title: t('why6'), body: t('why6Body') },
  ];
  const steps = [t('step1'), t('step2'), t('step3'), t('step4')];
  const faqs = [1, 2, 3, 4, 5] as const;

  return (
    <div>
      {on.welcome ? <WelcomeChooser options={welcome} currency={currency} locale={locale} /> : null}
      <Hero
        choices={choices}
        locale={locale}
        currency={currency}
        kicker={pick(settings.hero.kicker, locale, hero('kicker'))}
        title={pick(settings.hero.title, locale, hero('title'))}
        body={pick(settings.hero.body, locale, hero('body'))}
      />

      {on.stats ? (
        <section className="border-b border-sand-300 bg-white">
          <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 md:grid-cols-4">
            {stats.map(({ icon: Icon, value, label }) => (
              <li key={label} className="flex items-center gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50">
                  <Icon className="h-6 w-6 text-gold-dark" aria-hidden />
                </span>
                <span>
                  <span className="block font-display text-2xl text-ink">{value}</span>
                  <span className="text-sm text-ink-muted">{label}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {on.desert && showDesert ? (
        <section id="desert-safaris" className="mx-auto max-w-6xl px-4 py-16">
          <SectionHead
            kicker={t('desertKicker')}
            title={t('desert')}
            lead={t('desertLead')}
            href="/desert-safaris"
            cta={t('desertCta')}
          />
          <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {desert.items.map((item) => (
              <ProductCard key={item.slug} product={item} locale={locale} currency={currency} />
            ))}
          </div>
        </section>
      ) : null}

      {on.gallery && showDesert ? (
        <section className="mx-auto max-w-6xl px-4 pb-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ['balloon', t('galleryBalloon')],
              ['desert-footprints', t('galleryDunes')],
              ['camel', t('galleryCamel')],
              ['desert-camp', t('galleryCamp')],
            ].map(([kind, label]) => (
              <figure
                key={kind}
                className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-brand-700"
              >
                <ExperiencePhoto
                  kind={kind!}
                  title={label!}
                  sizes="(min-width: 768px) 25vw, 50vw"
                />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-700/90 to-transparent p-4 text-sm font-semibold text-white">
                  {label}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ) : null}

      {(on.fleet && showCars) || on.driver || on.places ? (
        <section id="car-with-driver" className="mt-16 bg-brand-700 py-16 text-white">
          <div className="mx-auto max-w-6xl px-4 space-y-16">
            {on.fleet && showCars ? (
              <div>
                <SectionHead
                  dark
                  kicker={t('fleetKicker')}
                  title={t('fleet')}
                  lead={t('fleetLead')}
                  href="/car-with-driver"
                  cta={t('fleetCta')}
                />
                <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {vehicles.slice(0, 6).map((item, index) => (
                    <CarCard
                      key={item.slug}
                      product={item}
                      locale={locale}
                      currency={currency}
                      highlight={index === 1}
                    />
                  ))}
                </div>
              </div>
            ) : null}
            {on.driver && showCars && driverOnly ? (
              <div className="grid items-center gap-6 overflow-hidden rounded-[2rem] border border-white/10 bg-white/5 md:grid-cols-[1fr_1.2fr]">
                <div className="relative aspect-[4/3] md:h-full md:aspect-auto">
                  <ExperiencePhoto
                    kind={driverOnly.imageKey}
                    title={t('driverTitle')}
                    sizes="(min-width: 768px) 45vw, 100vw"
                  />
                </div>
                <div className="p-6 md:p-8">
                  <p className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-accent">
                    <KeyRound className="h-4 w-4" aria-hidden />
                    {t('driverKicker')}
                  </p>
                  <h3 className="mt-3 font-display text-3xl md:text-4xl">{t('driverTitle')}</h3>
                  <p className="mt-3 text-white/75">{t('driverBody')}</p>
                  <Button asChild variant="cta" className="mt-6">
                    <Link href={`/${driverOnly.categorySlug}/${driverOnly.slug}`}>
                      {t('driverCta')}
                    </Link>
                  </Button>
                </div>
              </div>
            ) : null}
            {on.places ? (
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">
                  {t('placesKicker')}
                </p>
                <h3 className="mt-2 font-display text-3xl md:text-4xl">{t('placesTitle')}</h3>
                <p className="mt-3 max-w-2xl text-white/75">{t('placesLead')}</p>
                <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
                  {[
                    ['burj-khalifa', t('placeDowntown')],
                    ['museum-future', t('placeMuseum')],
                    ['dubai-frame', t('placeFrame')],
                    ['dubai-marina', t('placeMarina')],
                  ].map(([kind, label]) => (
                    <figure
                      key={kind}
                      className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-brand-700"
                    >
                      <ExperiencePhoto
                        kind={kind!}
                        title={label!}
                        sizes="(min-width: 768px) 25vw, 50vw"
                      />
                      <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-700/90 to-transparent p-4 text-sm font-semibold text-white">
                        {label}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {on.airport && showAirport ? (
        <section id="airport-transfers" className="mx-auto max-w-6xl px-4 pt-16">
          <div className="grid items-center gap-8 overflow-hidden rounded-[2rem] border border-sand-300 bg-white shadow-card lg:grid-cols-[1.1fr_1fr]">
            <div className="relative aspect-[16/10] lg:h-full lg:aspect-auto">
              <ExperiencePhoto
                kind="airport"
                title={t('airportTitle')}
                sizes="(min-width: 1024px) 50vw, 100vw"
              />
            </div>
            <div className="p-6 md:p-10">
              <p className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.2em] text-gold-dark">
                <Plane className="h-4 w-4" aria-hidden />
                {t('airportKicker')}
              </p>
              <h2 className="mt-3 font-display text-4xl md:text-5xl">{t('airportTitle')}</h2>
              <p className="mt-3 text-ink-muted">{t('airportLead')}</p>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {[
                  { icon: PlaneLanding, label: t('airportTrack') },
                  { icon: UserCheck, label: t('airportMeet') },
                  { icon: Clock3, label: t('airportWait') },
                  { icon: Tag, label: t('airportFixed') },
                ].map(({ icon: Icon, label }) => (
                  <li key={label} className="flex items-center gap-3 text-sm text-ink">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50">
                      <Icon className="h-4 w-4 text-gold-dark" aria-hidden />
                    </span>
                    {label}
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <Button asChild variant="cta" size="lg">
                  <Link href="/airport-transfers">{t('airportCta')}</Link>
                </Button>
                <p className="text-sm text-ink-muted">
                  {t('airportFrom')}{' '}
                  <Price
                    amountMinor={minPrice(airport)}
                    currency={currency}
                    locale={locale}
                    className="font-semibold text-ink"
                  />
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {on.why ? (
        <section className="mx-auto max-w-6xl px-4 py-16">
          <SectionHead kicker={t('whyKicker')} title={t('whyTitle')} lead={t('whyLead')} />
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {why.map(({ icon: Icon, title, body }) => (
              <li
                key={title}
                className="rounded-3xl border border-sand-300 bg-white p-6 shadow-card"
              >
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-700">
                  <Icon className="h-6 w-6 text-accent" aria-hidden />
                </span>
                <h3 className="mt-4 font-display text-2xl">{title}</h3>
                <p className="mt-2 text-ink-muted">{body}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {on.how ? (
        <section className="bg-sand-100 py-16">
          <div className="mx-auto max-w-6xl px-4">
            <SectionHead kicker={t('howKicker')} title={t('howTitle')} />
            <ol className="mt-8 grid gap-5 md:grid-cols-4">
              {steps.map((step, index) => (
                <li key={step} className="rounded-3xl bg-white p-6">
                  <span className="font-display text-4xl text-gold">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <p className="mt-3 font-semibold text-ink">{step}</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    {t(`step${index + 1}Body` as 'step1Body')}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      {on.faq ? (
        <section className="mx-auto max-w-3xl px-4 py-16">
          <SectionHead kicker={t('faqKicker')} title={t('faqTitle')} />
          <div className="mt-6 space-y-3">
            {faqs.map((n) => (
              <details key={n} className="group rounded-2xl border border-sand-300 bg-white p-5">
                <summary className="cursor-pointer list-none font-semibold text-ink marker:hidden">
                  <span className="flex items-center justify-between gap-4">
                    {t(`faq${n}` as 'faq1')}
                    <span className="text-gold-dark transition group-open:rotate-45" aria-hidden>
                      +
                    </span>
                  </span>
                </summary>
                <p className="mt-3 text-ink-muted">{t(`faq${n}Answer` as 'faq1Answer')}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {on.cta ? (
        <section className="mx-auto max-w-6xl px-4 pt-4">
          <div className="relative isolate overflow-hidden rounded-[2rem] bg-brand-700 px-6 py-12 text-white md:px-12">
            <div className="absolute inset-0 -z-10 opacity-40">
              <ExperiencePhoto kind="dubai-night" title="" sizes="100vw" />
            </div>
            <div className="max-w-xl">
              <h2 className="font-display text-4xl">{t('ctaTitle')}</h2>
              <p className="mt-3 text-white/80">{t('ctaBody')}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild variant="cta" size="lg">
                  <Link href="/car-with-driver">
                    <CarFront className="h-5 w-5" aria-hidden />
                    {t('ctaBook')}
                  </Link>
                </Button>
                <Button asChild variant="light" size="lg">
                  <WhatsAppLink>
                    <MessageCircle className="h-5 w-5" aria-hidden />
                    {t('ctaWhatsapp')}
                  </WhatsAppLink>
                </Button>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {on.newsletter ? (
        <section className="mx-auto max-w-3xl px-4 py-16">
          <h2 className="flex items-center gap-2 font-display text-3xl">
            <BadgeCheck className="h-6 w-6 text-gold-dark" aria-hidden />
            {t('newsletter')}
          </h2>
          <p className="mt-2 text-ink-muted">{t('newsletterLead')}</p>
          <div className="mt-4">
            <NewsletterForm />
          </div>
        </section>
      ) : null}
    </div>
  );
}

function SectionHead({
  kicker,
  title,
  lead,
  href,
  cta,
  dark = false,
}: {
  kicker: string;
  title: string;
  lead?: string;
  href?: string;
  cta?: string;
  dark?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <p
          className={`text-sm font-semibold uppercase tracking-[0.2em] ${dark ? 'text-accent' : 'text-gold-dark'}`}
        >
          {kicker}
        </p>
        <h2 className="mt-2 font-display text-4xl md:text-5xl">{title}</h2>
        {lead ? (
          <p className={`mt-3 ${dark ? 'text-white/75' : 'text-ink-muted'}`}>{lead}</p>
        ) : null}
      </div>
      {href && cta ? (
        <Button asChild variant={dark ? 'light' : 'outline'}>
          <Link href={href}>{cta}</Link>
        </Button>
      ) : null}
    </div>
  );
}
