'use client';

import * as Accordion from '@radix-ui/react-accordion';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { FAQ_HOME } from '@/content/desert';
import { Button } from '@/components/ui/button';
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
    <section className="py-12 lg:py-20">
      <div className="mx-auto grid max-w-[1320px] gap-6 px-5 sm:px-10 lg:grid-cols-[4fr_8fr] lg:gap-20">
        <div>
          <h2 className="text-2xl font-extrabold text-ink lg:text-[32px]">{c('title')}</h2>
          <Button
            asChild
            variant="ghost"
            className="mt-5 hidden h-12 bg-stone text-ink hover:bg-line lg:inline-flex"
          >
            <Link href="/#faq-title">{c('all')}</Link>
          </Button>
        </div>
        <Accordion.Root
          type="single"
          collapsible
          value={open}
          onValueChange={setOpen}
          className="border-t border-line-strong"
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
