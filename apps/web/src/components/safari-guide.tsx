'use client';

import * as Accordion from '@radix-ui/react-accordion';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { HelpCard } from './listing-filters';

const ITEMS = ['change', 'pickup', 'weather'] as const;

/**
 * "Which safari is right for us?": heading on one side, a three-question accordion on the other
 * (stacked on phones). On phones the dark "Not sure which one?" card sits above it; on desktop
 * that card lives in the filter sidebar. The first answer is open on desktop only.
 */
export function SafariGuide() {
  const t = useTranslations('category.guide');
  const [open, setOpen] = useState('');
  // Decided after mount so server and client markup match; phones keep everything closed.
  useEffect(() => {
    if (window.matchMedia('(min-width: 1024px)').matches) setOpen('change');
  }, []);
  return (
    <section
      aria-labelledby="guide-title"
      className="mx-auto max-w-[1320px] px-5 pb-16 sm:px-10 lg:pb-24"
    >
      <HelpCard className="mt-10 lg:hidden" />
      <div className="grid gap-8 pt-12 lg:grid-cols-[1fr_1.5fr] lg:gap-16 lg:pt-[88px]">
        <div>
          <p className="inline-flex rounded-lg bg-peach px-3 py-[7px] text-xs font-bold uppercase leading-none tracking-[0.06em] text-terracotta-deep rtl:tracking-normal">
            {t('kicker')}
          </p>
          <h2
            id="guide-title"
            className="mt-3 text-[28px] font-extrabold leading-[1.15] tracking-[-0.025em] text-ink lg:text-[40px]"
          >
            {t('title')}
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">{t('lead')}</p>
        </div>
        <Accordion.Root type="single" collapsible value={open} onValueChange={setOpen}>
          {ITEMS.map((key) => (
            <Accordion.Item key={key} value={key} className="border-t border-line last:border-b">
              <Accordion.Header asChild>
                <h3>
                  <Accordion.Trigger className="group flex min-h-14 w-full items-center justify-between gap-4 py-3 text-start text-base font-bold leading-snug text-ink">
                    {t(`items.${key}.q`)}
                    <Plus
                      className="h-5 w-5 shrink-0 text-terracotta transition-transform group-data-[state=open]:rotate-45"
                      aria-hidden
                    />
                  </Accordion.Trigger>
                </h3>
              </Accordion.Header>
              <Accordion.Content className="overflow-hidden pb-4 text-[15px] leading-relaxed text-ink-muted">
                {t(`items.${key}.a`)}
              </Accordion.Content>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </div>
    </section>
  );
}
