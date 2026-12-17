'use client';

import * as Accordion from '@radix-ui/react-accordion';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { FAQ_HOME } from '@/content/desert';
import { Link } from '@/i18n/routing';

/** Quick answers: the first three home questions. First one opens on desktop only. */
const CONTACT_FAQ = FAQ_HOME.slice(0, 3);

export function ContactFaq() {
  const t = useTranslations('landing.faq');
  const c = useTranslations('contact.faq');
  const [open, setOpen] = useState('');
  useEffect(() => {
    if (window.matchMedia('(min-width: 1024px)').matches) setOpen('0');
  }, []);
  // Deliberately not a labelled region: shell.spec finds the cookie banner as the last region with a button.
  return (
    <section className="bg-stone py-12 lg:py-20">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-2xl font-extrabold text-ink lg:text-[32px]">{c('title')}</h2>
          <Link
            href="/#faq-title"
            className="hidden min-h-11 items-center text-[15px] font-bold text-terracotta-deep underline-offset-4 hover:underline lg:inline-flex"
          >
            {c('all')}
          </Link>
        </div>
        <Accordion.Root
          type="single"
          collapsible
          value={open}
          onValueChange={setOpen}
          className="mt-6 border-t border-line-strong"
        >
          {CONTACT_FAQ.map((id, i) => (
            <Accordion.Item
              key={id}
              value={String(i)}
              className="overflow-hidden border-b border-line-strong"
            >
              <Accordion.Header className="m-0">
                <Accordion.Trigger className="group flex min-h-14 w-full items-center justify-between gap-6 py-5 text-start text-base font-medium text-ink lg:text-lg">
                  {t(`items.${id}.q`)}
                  <Plus
                    className="h-5 w-5 shrink-0 text-terracotta-deep transition-transform group-data-[state=open]:rotate-45"
                    aria-hidden
                  />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="overflow-hidden text-[15px] leading-relaxed text-ink-muted">
                <p className="max-w-[640px] pb-5">{t(`items.${id}.a`)}</p>
              </Accordion.Content>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </div>
    </section>
  );
}
