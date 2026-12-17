'use client';

import type { CurrencyCode } from '@safeadventures/shared';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { BookingSheet } from './booking-sheet';
import { Price } from './price';
import { useSiteSettings, whatsappHref } from './site-settings';

/**
 * Sticky bottom bar on phones: "From AED X", the orange Check availability pill (opens the
 * booking sheet) and a round WhatsApp button. It lives at the end of the product page, so it
 * sticks to the bottom of the screen while the page is in view and scrolls away with the page end:
 * it never covers the footer. It sits above the cookie banner (`--banner-h`) and hides while any
 * dialog is open (Radix marks the body with `data-scroll-locked`). The sheet body is `children`.
 */
export function MobileBookBar({
  fromMinor,
  currency,
  whatsappMessage,
  children,
}: {
  fromMinor: number;
  currency: CurrencyCode;
  whatsappMessage: string;
  /** Content of the booking sheet. */
  children: React.ReactNode;
}) {
  const t = useTranslations('product.bar');
  const locale = useLocale();
  const settings = useSiteSettings();
  const [open, setOpen] = useState(false);

  // Tell the floating WhatsApp button to step aside while this bar is on screen.
  useEffect(() => {
    document.body.setAttribute('data-book-bar', '');
    return () => document.body.removeAttribute('data-book-bar');
  }, []);

  return (
    <>
      <div
        data-testid="mobile-book-bar"
        className="sticky z-30 -mx-5 mt-8 flex items-center gap-2 border-t border-line bg-surface px-4 py-3 min-[400px]:gap-3 min-[400px]:px-5 shadow-[0_-8px_24px_-12px_rgba(16,42,44,0.25)] sm:-mx-10 sm:px-10 lg:hidden [[data-scroll-locked]_&]:hidden"
        style={{ bottom: 'var(--banner-h, 0px)' }}
      >
        <p className="me-auto shrink-0 leading-none">
          <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted rtl:tracking-normal">
            {t('from')}
          </span>
          <Price
            amountMinor={fromMinor}
            currency={currency}
            locale={locale}
            className="mt-1.5 block whitespace-nowrap text-[15px] font-extrabold text-ink min-[400px]:text-xl"
            trim
          />
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-terracotta px-3.5 text-sm font-bold text-white min-[400px]:gap-2.5 min-[400px]:px-5 min-[400px]:text-[15px] shadow-glow transition-colors hover:bg-terracotta-deep"
        >
          {t('check')}
          <ArrowRight className="h-4 w-4 max-[399px]:hidden rtl:-scale-x-100" aria-hidden />
        </button>
        <a
          href={whatsappHref(settings, whatsappMessage)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('whatsapp')}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-whatsapp min-[400px]:h-12 min-[400px]:w-12 text-whatsapp-ink"
        >
          <MessageCircle className="h-6 w-6" aria-hidden />
        </a>
      </div>
      <BookingSheet
        open={open}
        onOpenChange={setOpen}
        title={t('sheetTitle')}
        closeLabel={t('close')}
      >
        {children}
      </BookingSheet>
    </>
  );
}
