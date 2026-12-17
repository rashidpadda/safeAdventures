'use client';

import * as Accordion from '@radix-ui/react-accordion';
import { Plus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { FAQ_COUNT } from '@/content/desert';
import { useSiteSettings } from '@/components/site-settings';
import { SectionHeading } from './heading';

/** "Good to know": Radix accordion, keyboard operable, 56px triggers. First item opens on desktop only. */
export function LandingFaq() {
  const t = useTranslations('landing.faq');
  const h = useTranslations('home.faq');
  const locale = useLocale();
  const { home } = useSiteSettings();
  const [open, setOpen] = useState('');
  // Decided after mount so server and client markup match; phones keep everything closed.
  useEffect(() => {
    if (window.matchMedia('(min-width: 1024px)').matches) setOpen('0');
  }, []);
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
    <section aria-labelledby="faq-title" className="bg-ivory py-14 sm:py-20">
      <div className="mx-auto max-w-3xl px-5 sm:px-10">
        <SectionHeading id="faq-title" kicker={t('kicker')} title={h('title')} />
        <Accordion.Root
          type="single"
          collapsible
          value={open}
          onValueChange={setOpen}
          className="mt-10 grid gap-3"
        >
          {items.map((item, i) => (
            <Accordion.Item
              key={i}
              value={String(i)}
              className="overflow-hidden rounded-2xl bg-surface shadow-card"
            >
              <Accordion.Header className="m-0">
                <Accordion.Trigger className="group flex min-h-14 w-full items-center justify-between gap-4 px-5 py-3 text-start text-base font-bold text-ink">
                  {item.q}
                  <Plus
                    className="h-5 w-5 shrink-0 text-terracotta-deep transition-transform group-data-[state=open]:rotate-45"
                    aria-hidden
                  />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="overflow-hidden text-[15px] leading-relaxed text-ink-muted data-[state=closed]:animate-[accordion-up_0.2s_ease-out] data-[state=open]:animate-[accordion-down_0.2s_ease-out]">
                <p className="px-5 pb-5">{item.a}</p>
              </Accordion.Content>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </div>
    </section>
  );
}
