'use client';

import { CURRENCIES, type CurrencyCode } from '@safeadventures/shared';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/routing';
import { useSiteSettings, whatsappHref } from './site-settings';
import { BrandLogo } from './brand-logo';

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
  const settings = useSiteSettings();
  const whatsapp = whatsappHref(settings);
  const address = locale === 'ar' ? settings.contact.address.ar : settings.contact.address.en;
  return (
    <footer className="mt-16 bg-brand-700 text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-4">
        <div>
          <BrandLogo
            tagline={locale === 'ar' ? 'الإمارات العربية المتحدة' : 'United Arab Emirates'}
          />
          <p className="mt-3 text-sm text-white/70">{t('blurb')}</p>
          <ul className="mt-4 space-y-2 text-sm text-white/80">
            <li className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-accent" aria-hidden />
              {address}
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-accent" aria-hidden />
              <a href={`tel:${settings.contact.phone.replace(/[^\d+]/g, '')}`} dir="ltr">
                {settings.contact.phone}
              </a>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-accent" aria-hidden />
              <a href={`mailto:${settings.contact.email}`}>{settings.contact.email}</a>
            </li>
            <li className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-accent" aria-hidden />
              <a href={whatsapp}>{nav('whatsapp')}</a>
            </li>
          </ul>
          <ul className="mt-5 flex flex-wrap gap-2 text-xs">
            {(['licensed', 'fixed', 'card', 'cash'] as const).map((chip) => (
              <li key={chip} className="rounded-full border border-accent/40 px-3 py-1 text-accent">
                {t(`chip_${chip}`)}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm text-accent">{t('adventures')}</p>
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
          <p className="mb-3 text-sm text-accent">{t('about')}</p>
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
              <Link href="/register">{nav('register')}</Link>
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
          <p className="mb-3 text-sm text-accent">{t('legal')}</p>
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
            className="mt-1 h-9 rounded-full border border-white/15 bg-transparent px-2 [&>option]:text-ink"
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
            className="mt-3 block w-fit text-sm hover:text-accent"
          >
            {locale === 'ar' ? nav('english') : nav('arabic')}
          </Link>
        </div>
      </div>
      <p className="border-t border-white/10 px-4 py-4 text-center text-sm text-white/60">
        {t('rights', { year: new Date().getFullYear() })}
      </p>
    </footer>
  );
}
