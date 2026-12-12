'use client';

import { CURRENCIES, type CurrencyCode } from '@safeadventures/shared';
import {
  Clock3,
  Heart,
  Menu,
  MessageCircle,
  Search,
  ShoppingBag,
  Tag,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link, usePathname, useRouter } from '@/i18n/routing';
import { useSiteSettings, whatsappHref } from './site-settings';
import { text } from '@/lib/locale';
import { BrandLogo } from './brand-logo';

interface Category {
  slug: string;
  group: string;
  name: { en: string; ar: string };
}

export function SiteHeader({
  categories,
  currency,
}: {
  categories: Category[];
  currency: CurrencyCode;
}) {
  const t = useTranslations('nav');
  const skip = useTranslations()('skip');
  const landing = useTranslations('landing.nav');
  const anchors = [
    { href: '/#adventures', label: landing('adventures') },
    { href: '/#packages', label: landing('packages') },
    { href: '/#gallery', label: landing('gallery') },
  ];
  const top = useTranslations('topbar');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<
    { slug: string; title: { en: string; ar: string }; categorySlug: string }[]
  >([]);
  const [counts, setCounts] = useState({ cart: 0, wish: 0 });

  useEffect(() => {
    const readWish = () => {
      const wish = JSON.parse(localStorage.getItem('sa_wishlist') ?? '[]') as string[];
      setCounts((current) => ({ ...current, wish: wish.length }));
    };
    readWish();
    window.addEventListener('sa-wishlist', readWish);
    return () => window.removeEventListener('sa-wishlist', readWish);
  }, []);

  useEffect(() => {
    void fetch('/v1/cart', { credentials: 'include' })
      .then((response) => (response.ok ? response.json() : null))
      .then((cart) => {
        if (cart?.items) setCounts((current) => ({ ...current, cart: cart.items.length }));
      })
      .catch(() => undefined);
  }, [pathname]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setHits([]);
      return;
    }
    const handle = setTimeout(() => {
      void fetch(`/v1/search?q=${encodeURIComponent(query)}`)
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => setHits(data?.products ?? []))
        .catch(() => setHits([]));
    }, 200);
    return () => clearTimeout(handle);
  }, [query]);

  function setCurrency(code: string) {
    document.cookie = `sa_currency=${code};path=/;max-age=31536000;samesite=lax`;
    router.refresh();
  }

  const whatsapp = whatsappHref(useSiteSettings());

  return (
    <header className="sticky top-0 z-40 border-b border-desert-gold/20 bg-dusk/85 text-white backdrop-blur-xl">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:m-2 focus:rounded-full focus:bg-surface focus:px-3 focus:py-2 focus:text-ink"
      >
        {skip}
      </a>
      <div className="hidden border-b border-white/10 bg-black/30 text-xs text-white/75 md:block">
        <ul className="mx-auto flex max-w-6xl items-center justify-center gap-6 px-4 py-1.5">
          <li className="inline-flex items-center gap-1.5">
            <Clock3 className="h-3.5 w-3.5 text-accent" aria-hidden />
            {top('support')}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 text-accent" aria-hidden />
            {top('fixed')}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Truck className="h-3.5 w-3.5 text-accent" aria-hidden />
            {top('airport')}
          </li>
        </ul>
      </div>
      <div className="mx-auto flex max-w-[1800px] items-center gap-3 px-4 py-3 lg:px-6">
        <Link href="/" aria-label="safeAdventures" className="shrink-0">
          <BrandLogo />
        </Link>
        <nav
          className="ms-4 hidden min-w-0 items-center gap-0.5 overflow-hidden xl:flex"
          aria-label={t('experiences')}
        >
          {categories.map((category) => (
            <Link
              key={category.slug}
              href={`/${category.slug}`}
              className={`whitespace-nowrap rounded-full px-3 py-2 text-sm transition hover:bg-white/10 ${
                pathname.startsWith(`/${category.slug}`) ? 'text-accent' : ''
              }`}
            >
              {text(category.name, locale)}
            </Link>
          ))}
          {anchors.map((anchor) => (
            <Link
              key={anchor.href}
              href={anchor.href}
              className="whitespace-nowrap rounded-full px-3 py-2 text-sm hover:bg-white/10"
            >
              {anchor.label}
            </Link>
          ))}
          <Link
            href="/why-us/safety"
            className="hidden whitespace-nowrap rounded-full px-3 py-2 text-sm hover:bg-white/10 min-[1500px]:inline"
          >
            {t('why')}
          </Link>
          <Link
            href="/blog"
            className="hidden whitespace-nowrap rounded-full px-3 py-2 text-sm hover:bg-white/10 min-[1700px]:inline"
          >
            {t('blog')}
          </Link>
          <Link
            href="/contact"
            className="whitespace-nowrap rounded-full px-3 py-2 text-sm hover:bg-white/10"
          >
            {t('contact')}
          </Link>
        </nav>
        <div className="relative ms-auto hidden xl:block">
          <label className="sr-only" htmlFor="site-search">
            {t('search')}
          </label>
          <Search
            className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-white/60"
            aria-hidden
          />
          <input
            id="site-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('search')}
            className="h-9 w-36 rounded-full border border-white/15 min-[1700px]:w-48 bg-white/10 ps-9 pe-3 text-sm text-white placeholder:text-white/50 focus:bg-surface focus:text-ink focus:outline-none"
          />
          {hits.length > 0 ? (
            <ul className="absolute end-0 z-50 mt-2 w-72 rounded-2xl border border-sand-300 bg-surface p-2 text-ink shadow-card">
              {hits.map((hit) => (
                <li key={hit.slug}>
                  <Link
                    className="block rounded-xl px-3 py-2 hover:bg-sand-100"
                    href={`/${hit.categorySlug}/${hit.slug}`}
                    onClick={() => setQuery('')}
                  >
                    {text(hit.title, locale)}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="ms-auto flex items-center gap-1 xl:ms-2">
          <label className="sr-only" htmlFor="currency">
            {t('currency')}
          </label>
          <select
            id="currency"
            className="hidden h-9 rounded-full border border-white/15 bg-transparent px-2 text-sm md:block [&>option]:text-ink"
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
          >
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
          <Link
            href={pathname}
            locale={locale === 'ar' ? 'en' : 'ar'}
            className="hidden rounded-full px-3 py-2 text-sm hover:bg-white/10 md:inline"
          >
            {locale === 'ar' ? t('english') : t('arabic')}
          </Link>
          <Link
            href="/wishlist"
            className="hidden items-center gap-1 rounded-full px-2 py-2 text-sm hover:bg-white/10 md:inline-flex"
            aria-label={`${t('wishlist')} (${counts.wish})`}
          >
            <Heart className="h-4 w-4" aria-hidden />
            {counts.wish}
          </Link>
          <Link
            href="/cart"
            className="inline-flex items-center gap-1 rounded-full px-2 py-2 text-sm hover:bg-white/10"
            aria-label={`${t('cart')} (${counts.cart})`}
          >
            <ShoppingBag className="h-4 w-4" aria-hidden />
            {counts.cart}
          </Link>
          <Link
            href="/login"
            className="hidden items-center gap-1 rounded-full px-2 py-2 text-sm hover:bg-white/10 lg:inline-flex"
            aria-label={t('login')}
          >
            <User className="h-4 w-4" aria-hidden />
          </Link>
          <a
            className="ms-1 hidden h-9 items-center gap-1.5 rounded-full bg-cta px-3 text-sm font-semibold text-jet hover:bg-cta-hover sm:inline-flex xl:max-[1699px]:w-9 xl:max-[1699px]:justify-center xl:max-[1699px]:px-0"
            href={whatsapp}
            aria-label={t('whatsapp')}
          >
            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden />
            <span className="xl:max-[1699px]:sr-only">{t('whatsapp')}</span>
          </a>
          <button className="ms-1 xl:hidden" aria-label={t('menu')} onClick={() => setOpen(true)}>
            <Menu />
          </button>
        </div>
      </div>
      {open ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-dusk p-6 xl:hidden">
          <button className="mb-6" aria-label={t('close')} onClick={() => setOpen(false)}>
            <X />
          </button>
          <div className="grid gap-4 text-lg">
            {categories.map((category) => (
              <Link key={category.slug} href={`/${category.slug}`} onClick={() => setOpen(false)}>
                {text(category.name, locale)}
              </Link>
            ))}
            {anchors.map((anchor) => (
              <Link key={anchor.href} href={anchor.href} onClick={() => setOpen(false)}>
                {anchor.label}
              </Link>
            ))}
            <Link href="/why-us/safety" onClick={() => setOpen(false)}>
              {t('why')}
            </Link>
            <Link href="/blog" onClick={() => setOpen(false)}>
              {t('blog')}
            </Link>
            <Link href="/contact" onClick={() => setOpen(false)}>
              {t('contact')}
            </Link>
            <Link href="/find-booking" onClick={() => setOpen(false)}>
              {t('findBooking')}
            </Link>
            <Link href="/login" onClick={() => setOpen(false)}>
              {t('login')}
            </Link>
            <Link href="/register" onClick={() => setOpen(false)}>
              {t('register')}
            </Link>
            <Link
              href={pathname}
              locale={locale === 'ar' ? 'en' : 'ar'}
              onClick={() => setOpen(false)}
            >
              {locale === 'ar' ? t('english') : t('arabic')}
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
