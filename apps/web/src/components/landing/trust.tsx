'use client';

import * as Accordion from '@radix-ui/react-accordion';
import {
  BadgeCheck,
  ChevronDown,
  ExternalLink,
  Headset,
  HeartPulse,
  Info,
  MessageSquareQuote,
  ShieldCheck,
  Umbrella,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import { REVIEW_PLATFORMS } from '@safeadventures/shared';
import { useLocale, useTranslations } from 'next-intl';
import { FAQ_COUNT, SAFETY_ITEMS } from '@/content/desert';
import { useSiteSettings } from '@/components/site-settings';
import { SectionHeading } from './heading';
import { Reveal, RevealItem, Tilt } from './motion';

const SAFETY_ICONS: Record<(typeof SAFETY_ITEMS)[number], LucideIcon> = {
  licensed: BadgeCheck,
  rollCage: ShieldCheck,
  firstAid: HeartPulse,
  insured: Umbrella,
  guides: UserCheck,
  support: Headset,
};

export function LandingSafety() {
  const t = useTranslations('landing.safety');
  return (
    <section aria-labelledby="safety-title" className="bg-white py-24">
      <div className="mx-auto max-w-7xl px-4">
        <SectionHeading center id="safety-title" kicker={t('kicker')} title={t('title')} />
        <Reveal as="ul" className="mt-12 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {SAFETY_ITEMS.map((key) => {
            const Icon = SAFETY_ICONS[key];
            return (
              <RevealItem as="li" key={key}>
                <div className="group flex h-full flex-col items-center gap-3 rounded-3xl border border-desert-gold/40 bg-surface p-5 text-center shadow-sm transition hover:-translate-y-1 hover:shadow-glow">
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-dusk text-desert-gold transition group-hover:bg-sunset group-hover:text-jet">
                    <Icon className="h-7 w-7" aria-hidden />
                  </span>
                  <span className="text-sm font-semibold text-ink">{t(`items.${key}`)}</span>
                </div>
              </RevealItem>
            );
          })}
        </Reveal>
        <p className="mx-auto mt-10 flex max-w-3xl items-start gap-3 rounded-2xl border-s-4 border-ember bg-surface p-5 text-ink">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-ember" aria-hidden />
          {t('note')}
        </p>
      </div>
    </section>
  );
}

/** No invented reviews: placeholders that link out to the platforms set in the admin. */
export function LandingTestimonials() {
  const t = useTranslations('landing.testimonials');
  const settings = useSiteSettings();
  return (
    <section
      aria-labelledby="reviews-title"
      className="relative overflow-hidden bg-white py-24 text-ink"
    >
      <div className="mx-auto max-w-7xl px-4">
        <SectionHeading
          center
          id="reviews-title"
          kicker={t('kicker')}
          title={t('title')}
          lead={t('lead')}
        />
        <Reveal className="mt-14 grid gap-6 [perspective:1400px] md:grid-cols-3" stagger={0.15}>
          {REVIEW_PLATFORMS.map((platform, i) => {
            const href = settings.reviewLinks[platform]?.trim();
            const name = t(`platforms.${platform}`);
            return (
              <RevealItem
                key={platform}
                variants={{
                  hidden: { opacity: 0, rotateY: i === 0 ? 30 : i === 2 ? -30 : 0, z: -120 },
                  shown: { opacity: 1, rotateY: 0, z: 0, transition: { duration: 0.8 } },
                }}
              >
                <Tilt className="h-full">
                  <div className="flex h-full flex-col rounded-3xl border border-desert-gold/40 bg-[#1a1a1a] p-7 text-white shadow-[0_24px_48px_-24px_rgba(0,0,0,0.45)]">
                    <MessageSquareQuote className="h-10 w-10 text-desert-gold" aria-hidden />
                    <p className="mt-4 font-display text-2xl uppercase">{t('placeholderTitle')}</p>
                    <p className="mt-2 flex-1 text-white/70">{t('placeholderBody')}</p>
                    <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/15 pt-4">
                      <span className="rounded-full bg-champagne px-3 py-1 text-sm font-bold text-jet">
                        {name}
                      </span>
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sm font-semibold text-desert-gold hover:underline"
                        >
                          {t('reviewOn', { platform: name })}
                          <ExternalLink className="h-4 w-4" aria-hidden />
                        </a>
                      ) : (
                        <span className="text-sm text-white/50">{t('notLinked')}</span>
                      )}
                    </div>
                  </div>
                </Tilt>
              </RevealItem>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}

export function LandingFaq() {
  const t = useTranslations('landing.faq');
  const locale = useLocale();
  const { home } = useSiteSettings();
  const pick = (value: { en: string; ar: string }) =>
    (locale === 'ar' ? value.ar : value.en) || value.en;
  // Questions written in the admin replace the built-in ones.
  const items = home.faq.length
    ? home.faq.map((item) => ({ q: pick(item.q), a: pick(item.a) }))
    : Array.from({ length: FAQ_COUNT }, (_, i) => ({
        q: t(`items.${i}.q`),
        a: t(`items.${i}.a`),
      }));
  return (
    <section aria-labelledby="faq-title" className="bg-white py-24">
      <div className="mx-auto max-w-3xl px-4">
        <SectionHeading center id="faq-title" kicker={t('kicker')} title={t('title')} />
        <Accordion.Root type="single" collapsible className="mt-12 space-y-3">
          {items.map((item, i) => (
            <Accordion.Item
              key={i}
              value={String(i)}
              className="overflow-hidden rounded-2xl border border-desert-gold/40 bg-surface data-[state=open]:shadow-glow"
            >
              <Accordion.Header>
                <Accordion.Trigger className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-start font-semibold text-ink hover:text-gold-dark">
                  {item.q}
                  <ChevronDown
                    className="h-5 w-5 shrink-0 text-sunset transition group-data-[state=open]:rotate-180"
                    aria-hidden
                  />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="accordion-content overflow-hidden text-ink-muted">
                <p className="px-5 pb-5">{item.a}</p>
              </Accordion.Content>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </div>
    </section>
  );
}
