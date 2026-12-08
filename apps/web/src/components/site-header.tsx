'use client';

import { CURRENCIES, type CurrencyCode } from '@safeadventures/shared';
import { Menu, Search, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link, usePathname, useRouter } from '@/i18n/routing';
import { text } from '@/lib/locale';

interface Category {
  slug: string;
  group: string;
  name: { en: string; ar: string };
}

const groups = ['desert', 'attractions', 'sport', 'tours', 'cruise', 'water', 'transfers'] as const;

export function SiteHeader({
  categories,
  currency,
}: {
  categories: Category[];
  currency: CurrencyCode;
}) {
  const t = useTranslations('nav');
  const skip = useTranslations()('skip');
  const groupsT = useTranslations('groups');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mega, setMega] = useState(false);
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

  const whatsapp = `https://wa.me/${process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '971500000000'}`;

  return (
    <header className="sticky top-0 z-40 bg-brand-700 text-white">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:m-2 focus:rounded-full focus:bg-white focus:px-3 focus:py-2 focus:text-ink"
      >
        {skip}
      </a>
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link href="/" className="font-display text-2xl tracking-tight">
          safe<span className="italic">Adventures</span>
        </Link>
        <nav className="ms-4 hidden items-center gap-4 lg:flex" aria-label={t('experiences')}>
          <button
            className="rounded-full px-3 py-2 text-sm hover:bg-white/10"
            aria-expanded={mega}
            onClick={() => setMega((value) => !value)}
          >
            {t('experiences')}
          </button>
          <Link href="/why-us/safety" className="text-sm hover:underline">
            {t('why')}
          </Link>
          <Link href="/blog" className="text-sm hover:underline">
            {t('blog')}
          </Link>
          <Link href="/trade" className="text-sm hover:underline">
            {t('trade')}
          </Link>
        </nav>
        <div className="relative ms-auto hidden md:block">
          <label className="sr-only" htmlFor="site-search">
            {t('search')}
          </label>
          <Search
            className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-ink-muted"
            aria-hidden
          />
          <input
            id="site-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('search')}
            className="h-9 w-56 rounded-full border border-white/20 bg-white ps-9 pe-3 text-sm text-ink"
          />
          {hits.length > 0 ? (
            <ul className="absolute z-50 mt-2 w-72 rounded-2xl border border-sand-300 bg-white p-2 text-ink shadow-card">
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
        <label className="sr-only" htmlFor="currency">
          {t('currency')}
        </label>
        <select
          id="currency"
          className="hidden h-9 rounded-full bg-brand-500 px-2 text-sm md:block"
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
          className="hidden text-sm md:inline"
        >
          {locale === 'ar' ? t('english') : t('arabic')}
        </Link>
        <Link
          href="/wishlist"
          className="hidden text-sm md:inline"
          aria-label={`${t('wishlist')} (${counts.wish})`}
        >
          {t('wishlist')} ({counts.wish})
        </Link>
        <Link href="/cart" className="text-sm" aria-label={`${t('cart')} (${counts.cart})`}>
          {t('cart')} ({counts.cart})
        </Link>
        <a className="hidden text-sm lg:inline" href={whatsapp}>
          {t('whatsapp')}
        </a>
        <Link href="/login" className="hidden text-sm lg:inline">
          {t('login')}
        </Link>
        <button className="lg:hidden" aria-label={t('menu')} onClick={() => setOpen(true)}>
          <Menu />
        </button>
      </div>
      {mega ? (
        <div className="hidden border-t border-white/10 bg-brand-700 lg:block">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-4">
            {groups.map((group) => (
              <div key={group}>
                <p className="mb-2 text-sm text-brand-50">{groupsT(group)}</p>
                <ul className="space-y-1">
                  {categories
                    .filter((category) => category.group === group)
                    .map((category) => (
                      <li key={category.slug}>
                        <Link
                          className="text-sm hover:underline"
                          href={`/${category.slug}`}
                          onClick={() => setMega(false)}
                        >
                          {text(category.name, locale)}
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {open ? (
        <div className="fixed inset-0 z-50 bg-brand-700 p-6 lg:hidden">
          <button className="mb-6" aria-label={t('close')} onClick={() => setOpen(false)}>
            <X />
          </button>
          <div className="grid gap-4 text-lg">
            {categories.map((category) => (
              <Link key={category.slug} href={`/${category.slug}`} onClick={() => setOpen(false)}>
                {text(category.name, locale)}
              </Link>
            ))}
            <Link href="/why-us/safety" onClick={() => setOpen(false)}>
              {t('why')}
            </Link>
            <Link href="/blog" onClick={() => setOpen(false)}>
              {t('blog')}
            </Link>
            <Link href="/find-booking" onClick={() => setOpen(false)}>
              {t('findBooking')}
            </Link>
            <Link href="/login" onClick={() => setOpen(false)}>
              {t('login')}
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
