'use client';

import { CURRENCIES, type CurrencyCode } from '@safeadventures/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/routing';

export function SiteFooter({
  categories,
  currency,
}: {
  categories: { slug: string; name: { en: string; ar: string } }[];
  currency: CurrencyCode;
}) {
  const t = useTranslations('footer');
  const nav = useTranslations('nav');
  const legal = useTranslations('legal');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  return (
    <footer className="mt-16 bg-brand-700 text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-4">
        <div>
          <p className="font-display text-2xl">safeAdventures</p>
          <p className="mt-3 text-sm text-brand-50">{t('blurb')}</p>
        </div>
        <div>
          <p className="mb-3 text-sm text-brand-50">{t('adventures')}</p>
          <ul className="space-y-2 text-sm">
            {categories.slice(0, 6).map((category) => (
              <li key={category.slug}>
                <Link href={`/${category.slug}`}>
                  {locale === 'ar' ? category.name.ar : category.name.en}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm text-brand-50">{t('about')}</p>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/why-us/safety">{nav('why')}</Link>
            </li>
            <li>
              <Link href="/blog">{nav('blog')}</Link>
            </li>
            <li>
              <Link href="/trade">{nav('trade')}</Link>
            </li>
            <li>
              <Link href="/events">{nav('events')}</Link>
            </li>
            <li>
              <Link href="/contact">{t('contact')}</Link>
            </li>
            <li>
              <Link href="/find-booking">{nav('findBooking')}</Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm text-brand-50">{t('legal')}</p>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/legal/terms">{legal('termsTitle')}</Link>
            </li>
            <li>
              <Link href="/legal/privacy">{legal('privacyTitle')}</Link>
            </li>
            <li>
              <Link href="/legal/cookies">{legal('cookiesTitle')}</Link>
            </li>
            <li>
              <Link href="/legal/cancellation">{legal('cancellationTitle')}</Link>
            </li>
            <li>
              <Link href="/legal/guidelines">{legal('guidelinesTitle')}</Link>
            </li>
          </ul>
          <label className="mt-4 block text-sm" htmlFor="footer-currency">
            {nav('currency')}
          </label>
          <select
            id="footer-currency"
            className="mt-1 h-9 rounded-full bg-brand-500 px-2"
            value={currency}
            onChange={(event) => {
              document.cookie = `sa_currency=${event.target.value};path=/;max-age=31536000;samesite=lax`;
              router.refresh();
            }}
          >
            {CURRENCIES.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
          <Link
            href={pathname}
            locale={locale === 'ar' ? 'en' : 'ar'}
            className="mt-3 inline-block text-sm"
          >
            {locale === 'ar' ? nav('english') : nav('arabic')}
          </Link>
        </div>
      </div>
      <p className="border-t border-white/10 px-4 py-4 text-center text-sm text-brand-50">
        {t('rights', { year: new Date().getFullYear() })}
      </p>
    </footer>
  );
}
