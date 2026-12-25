'use client';

import type { CurrencyCode } from '@safeadventures/shared';
import { Heart, MessageCircle, ShoppingBag, User } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link, usePathname } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { checkSession, ensureSession, hasSessionHint, SESSION_EVENT } from '@/lib/session';
import { BrandLogo } from './brand-logo';
import { LanguageSwitch } from './language-switch';
import { SiteHeaderDrawer, type NavLink } from './site-header-drawer';
import { SiteHeaderSearch } from './site-header-search';
import { useSiteSettings, whatsappHref } from './site-settings';
import { Button } from './ui/button';

const iconButton =
  'relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink transition-colors hover:bg-stone';

function Count({ value }: { value: number }) {
  if (value <= 0) return null;
  return (
    <span
      aria-hidden
      className="absolute end-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-terracotta-deep px-1 text-[11px] font-bold leading-none text-white"
    >
      {value > 99 ? '99+' : value}
    </span>
  );
}

/** True once the API has confirmed a session. Guests are never asked (see `lib/session`). */
function useSignedIn(): boolean {
  const [signed, setSigned] = useState(false);
  useEffect(() => {
    const sync = () => {
      if (!hasSessionHint()) return setSigned(false);
      void checkSession().then((user) => setSigned(user !== null));
    };
    sync();
    window.addEventListener(SESSION_EVENT, sync);
    return () => window.removeEventListener(SESSION_EVENT, sync);
  }, []);
  return signed;
}

/**
 * Sticky header. Below `xl` only the logo and a compact action cluster remain and everything else
 * lives in the drawer; the inline nav appears from 1280px so it can never overflow.
 */
export function SiteHeader({
  currency,
}: {
  currency: CurrencyCode;
  /** Ignored: car hire and other categories are no longer in the navigation. */
  categories?: unknown;
}) {
  const t = useTranslations('nav');
  const root = useTranslations();
  const pathname = usePathname();
  const [counts, setCounts] = useState({ cart: 0, wish: 0 });
  const whatsapp = whatsappHref(useSiteSettings());

  const links: NavLink[] = [
    { href: '/desert-safaris', label: t('desertSafaris'), match: '/desert-safaris' },
    { href: '/#adventures', label: t('experiencesLink') },
    { href: '/why-us/safety', label: t('whyUs'), match: '/why-us' },
    { href: '/blog', label: t('journal'), match: '/blog' },
    { href: '/contact', label: t('contact'), match: '/contact' },
  ];

  const signed = useSignedIn();
  const accountLabel = signed ? t('account') : t('signIn');

  useEffect(() => {
    const readWish = () => {
      try {
        const wish = JSON.parse(localStorage.getItem('sa_wishlist') ?? '[]') as string[];
        setCounts((current) => ({ ...current, wish: wish.length }));
      } catch {
        /* ignore a corrupt wishlist */
      }
    };
    readWish();
    window.addEventListener('sa-wishlist', readWish);
    return () => window.removeEventListener('sa-wishlist', readWish);
  }, []);

  // Refresh the cart count on navigation and whenever something is added without leaving the page.
  useEffect(() => {
    const readCart = () =>
      // The cart is the account's when signed in: renew an expired access cookie first.
      void ensureSession()
        .then(() => fetch('/v1/cart', { credentials: 'include' }))
        .then((response) => (response.ok ? response.json() : null))
        .then((cart) => {
          if (cart?.items) setCounts((current) => ({ ...current, cart: cart.items.length }));
        })
        .catch(() => undefined);
    readCart();
    window.addEventListener('sa-cart', readCart);
    return () => window.removeEventListener('sa-cart', readCart);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-50 focus:rounded-xl focus:bg-surface focus:px-4 focus:py-3 focus:text-ink focus:shadow-card"
      >
        {root('skip')}
      </a>
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-1 ps-4 pe-1.5 xl:h-20 xl:gap-5 xl:px-10 min-[1440px]:gap-[41px] min-[1440px]:px-[61px]">
        <Link href="/" className="me-auto inline-flex min-h-11 shrink-0 items-center xl:me-0">
          <BrandLogo size="sm" tagline={t('tagline')} className="xl:hidden" />
          <BrandLogo size="md" tagline={t('tagline')} className="hidden xl:inline-flex" />
        </Link>

        <nav aria-label={t('mainNav')} className="hidden xl:block">
          <ul className="flex items-center gap-0.5 2xl:gap-1">
            {links.map((link) => {
              const current = link.match ? pathname.startsWith(link.match) : false;
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={current ? 'page' : undefined}
                    className={cn(
                      'inline-flex h-[42px] items-center whitespace-nowrap rounded-xl px-3 text-sm font-semibold transition-colors hover:text-ink 2xl:px-4 2xl:text-[15px]',
                      current ? 'bg-stone text-ink' : 'text-ink/75',
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-0.5 xl:ms-auto xl:gap-1">
          <LanguageSwitch className="hidden xl:inline-flex" />
          <div className="hidden xl:block">
            <SiteHeaderSearch variant="popover" />
          </div>
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('whatsapp')}
            className={cn(
              iconButton,
              'bg-stone xl:w-auto xl:gap-2 xl:bg-stone xl:px-2.5 min-[1440px]:px-3.5',
            )}
          >
            <MessageCircle className="h-5 w-5" aria-hidden />
            <span className="hidden text-sm font-semibold min-[1440px]:inline">
              {t('whatsapp')}
            </span>
          </a>
          <Link href="/wishlist" className={cn(iconButton, 'hidden sm:inline-flex')}>
            <span className="sr-only">{`${t('wishlist')} (${counts.wish})`}</span>
            <Heart className="h-[22px] w-[22px]" aria-hidden />
            <Count value={counts.wish} />
          </Link>
          <Link href="/cart" className={iconButton}>
            <span className="sr-only">{`${t('cart')} (${counts.cart})`}</span>
            <ShoppingBag className="h-[22px] w-[22px]" aria-hidden />
            <Count value={counts.cart} />
          </Link>
          <Link
            href={signed ? '/account' : '/login'}
            aria-label={accountLabel}
            className={cn(
              iconButton,
              'hidden xl:inline-flex xl:w-auto xl:gap-2 xl:px-2.5 min-[1440px]:px-3',
            )}
          >
            <User className="h-[22px] w-[22px]" aria-hidden />
            <span className="hidden text-sm font-semibold min-[1440px]:inline">{accountLabel}</span>
          </Link>
          <Button asChild size="md" className="ms-1.5 hidden xl:inline-flex">
            <Link href="/desert-safaris">{t('bookNow')}</Link>
          </Button>
          <SiteHeaderDrawer
            links={links}
            currency={currency}
            whatsapp={whatsapp}
            wishCount={counts.wish}
            signedIn={signed}
          />
        </div>
      </div>
    </header>
  );
}
