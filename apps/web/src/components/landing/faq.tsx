'use client';

import * as Accordion from '@radix-ui/react-accordion';
import { MessageCircle, Plus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { FAQ_HOME } from '@/content/desert';
import { useSiteSettings, WhatsAppLink } from '@/components/site-settings';
import { Button } from '@/components/ui/button';
import { SectionHeading } from './heading';

/** Home shows at most this many questions, even when the CMS holds more (matches the board). */
const FAQ_HOME_MAX = 5;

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
    ? home.faq.slice(0, FAQ_HOME_MAX).map((item) => ({ q: pick(item.q), a: pick(item.a) }))
    : FAQ_HOME.map((i) => ({
        q: t(`items.${i}.q`),
        a: t(`items.${i}.a`),
      }));
  return (
    <section aria-labelledby="faq-title" className="bg-stone py-14 sm:py-20 lg:py-[120px]">
      <div className="mx-auto grid max-w-[1320px] gap-8 px-5 sm:px-10 lg:grid-cols-[5fr_7fr] lg:gap-24">
        <div>
          <SectionHeading id="faq-title" kicker={t('kicker')} title={h('title')} />
          <p className="mt-4 max-w-[380px] text-[15px] leading-[1.7] text-ink-muted lg:mt-5 lg:text-[17px]">
            {h('lead')}
          </p>
          <Button asChild variant="whatsapp" size="lg" className="mt-6 lg:mt-8">
            <WhatsAppLink>
              <MessageCircle className="h-5 w-5" aria-hidden />
              {h('ask')}
            </WhatsAppLink>
          </Button>
        </div>
        <Accordion.Root
          type="single"
          collapsible
          value={open}
          onValueChange={setOpen}
          className="border-t border-line-strong"
        >
          {items.map((item, i) => (
            <Accordion.Item
              key={i}
              value={String(i)}
              className="overflow-hidden border-b border-line-strong"
            >
              <Accordion.Header className="m-0">
                <Accordion.Trigger className="group flex min-h-14 w-full items-center justify-between gap-6 py-5 text-start text-base font-medium text-ink lg:py-[30px] lg:text-xl">
                  {item.q}
                  <Plus
                    className="h-5 w-5 shrink-0 text-terracotta-deep transition-transform group-data-[state=open]:rotate-45"
                    aria-hidden
                  />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="overflow-hidden text-[15px] leading-relaxed text-ink-muted data-[state=closed]:animate-[accordion-up_0.2s_ease-out] data-[state=open]:animate-[accordion-down_0.2s_ease-out]">
                <p className="max-w-[560px] pb-5 lg:pb-[30px] lg:text-base lg:leading-[1.75]">
                  {item.a}
                </p>
              </Accordion.Content>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </div>
    </section>
  );
}
