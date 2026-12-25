'use client';

import * as Dialog from '@radix-ui/react-dialog';
import type { CurrencyCode } from '@safeadventures/shared';
import { ChevronRight, Heart, MessageCircle, Menu, User, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link, usePathname } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { Button } from './ui/button';
import { CurrencySwitcher } from './currency-switcher';
import { LanguageSwitch } from './language-switch';
import { SiteHeaderSearch } from './site-header-search';

export interface NavLink {
  href: string;
  label: string;
  /** Path prefix that marks the link as the current section. */
  match?: string;
}

/**
 * Full-height menu below `xl`. A Radix dialog: focus is trapped, Escape closes, scroll is locked
 * and focus returns to the hamburger. It slides in from the start edge (left in English, right in Arabic).
 */
export function SiteHeaderDrawer({
  links,
  currency,
  whatsapp,
  wishCount,
  signedIn,
}: {
  links: NavLink[];
  currency: CurrencyCode;
  whatsapp: string;
  wishCount: number;
  signedIn: boolean;
}) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  useEffect(() => setOpen(false), [pathname]);

  const row =
    'flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl px-4 text-base font-semibold text-ink transition-colors hover:bg-stone';

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label={t('openMenu')}
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-ink transition-colors hover:bg-stone xl:hidden"
        >
          <Menu className="h-6 w-6" aria-hidden />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/50 motion-safe:animate-[fade-in_0.2s_ease-out]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 start-0 z-50 flex w-[min(88vw,380px)] flex-col overflow-y-auto bg-surface shadow-card focus:outline-none motion-safe:animate-[drawer-in_0.25s_ease-out] motion-safe:rtl:animate-[drawer-in-rtl_0.25s_ease-out]"
        >
          <div className="flex items-center justify-between ps-5 pe-3 pt-3.5 pb-2.5">
            <Dialog.Title className="text-xl font-extrabold text-ink">
              {t('menuTitle')}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t('close')}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-stone text-ink"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </Dialog.Close>
          </div>

          <nav aria-label={t('menuTitle')} className="px-3 py-1">
            <ul>
              {links.map((link) => {
                const current = link.match ? pathname.startsWith(link.match) : false;
                return (
                  <li key={link.href}>
                    <Dialog.Close asChild>
                      <Link
                        href={link.href}
                        aria-current={current ? 'page' : undefined}
                        className={cn(row, current && 'bg-stone')}
                      >
                        {link.label}
                        <ChevronRight
                          className="h-[18px] w-[18px] shrink-0 text-ink-muted rtl:-scale-x-100"
                          aria-hidden
                        />
                      </Link>
                    </Dialog.Close>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="mt-2 grid gap-1 border-t border-line px-3 py-3">
            <Dialog.Close asChild>
              <Link href="/find-booking" className={row}>
                {t('findBooking')}
              </Link>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Link href="/wishlist" className={row}>
                <span className="inline-flex items-center gap-2.5">
                  <Heart className="h-5 w-5" aria-hidden />
                  {t('wishlist')}
                </span>
                <span className="text-sm text-ink-muted">{wishCount}</span>
              </Link>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Link href={signedIn ? '/account' : '/login'} className={row}>
                <span className="inline-flex items-center gap-2.5">
                  <User className="h-5 w-5" aria-hidden />
                  {signedIn ? t('account') : t('signIn')}
                </span>
              </Link>
            </Dialog.Close>
          </div>

          <div className="grid gap-3 border-t border-line px-5 py-4">
            <SiteHeaderSearch variant="inline" onNavigate={close} />
            <div className="flex items-center gap-2">
              <LanguageSwitch onNavigate={close} className="bg-stone" />
              <CurrencySwitcher currency={currency} id="drawer-currency" className="ms-auto" />
            </div>
          </div>

          <div className="mt-auto grid gap-3 px-5 pt-2 pb-7">
            <Button asChild variant="whatsapp" size="lg" className="w-full">
              <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-5 w-5" aria-hidden />
                {t('chatWhatsapp')}
              </a>
            </Button>
            <Button asChild size="lg" className="w-full">
              <Link href="/desert-safaris">{t('bookNow')}</Link>
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
