'use client';

import { SOCIAL_NETWORKS, type CurrencyCode } from '@safeadventures/shared';
import { Facebook, Instagram, MessageCircle, Music2, Youtube } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { PACKAGES } from '@/content/desert';
import { licenceDetailsOf } from '@/lib/placeholders';
import { BrandLogo } from './brand-logo';
import { CurrencySwitcher } from './currency-switcher';
import { FooterAnchor, FooterColumn, FooterLink } from './footer-columns';
import { Button } from './ui/button';
import { LanguageSwitch } from './language-switch';
import { useSiteSettings, whatsappHref } from './site-settings';

const SOCIAL_ICONS = { instagram: Instagram, facebook: Facebook, tiktok: Music2, youtube: Youtube };
const SOCIAL_NAMES = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  youtube: 'YouTube',
};
const LEGAL_SLUGS = ['terms', 'privacy', 'cookies', 'cancellation', 'guidelines'] as const;

export function SiteFooter({ currency }: { categories?: unknown; currency: CurrencyCode }) {
  const t = useTranslations('footer');
  const land = useTranslations('landing');
  const nav = useTranslations('nav');
  const legal = useTranslations('legal');
  const locale = useLocale();
  const settings = useSiteSettings();
  const address = locale === 'ar' ? settings.contact.address.ar : settings.contact.address.en;
  const socials = SOCIAL_NETWORKS.filter((key) => settings.social[key]);
  // Only the licence details the owner has filled in.
  const details = licenceDetailsOf(settings.business, locale);
  const licence = (
    [
      ['dtcm', 'licenceDtcm'],
      ['trn', 'licenceTrn'],
      ['address', 'licenceAddress'],
    ] as const
  ).flatMap(([key, message]) => {
    const value = details[key];
    return value ? [[key, message, value] as const] : [];
  });

  return (
    <footer className="bg-ink-deep text-white/80">
      <div className="mx-auto max-w-[1320px] px-5 pb-8 pt-14 sm:px-10 lg:pt-20">
        <div className="grid grid-cols-1 gap-x-8 gap-y-10 min-[380px]:grid-cols-2 lg:grid-cols-[4fr_2fr_2fr_2fr] lg:gap-x-12">
          <div className="min-[380px]:col-span-2 lg:col-span-1">
            <Link href="/" className="inline-block">
              <BrandLogo tone="light" size="lg" tagline={nav('tagline')} />
            </Link>
            <p className="mt-5 max-w-xs text-sm leading-[1.8]">{t('aboutBrand')}</p>
            {socials.length ? (
              <ul className="mt-4 flex gap-2" aria-label={land('footer.social')}>
                {socials.map((key) => {
                  const Icon = SOCIAL_ICONS[key];
                  return (
                    <li key={key}>
                      <a
                        href={settings.social[key]}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={SOCIAL_NAMES[key]}
                        className="grid h-11 w-11 place-items-center rounded-xl border border-white/20 text-white transition-colors hover:bg-white/10"
                      >
                        <Icon className="h-[18px] w-[18px]" aria-hidden />
                      </a>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>

          <FooterColumn title={t('safaris')}>
            {PACKAGES.map((pkg) => (
              <FooterLink key={pkg.key} href={`/desert-safaris/${pkg.slug}`}>
                {land(`packages.items.${pkg.key}.name`)}
              </FooterLink>
            ))}
            <FooterLink href="/desert-safaris" className="font-semibold text-white">
              {land('footer.allSafaris')}
            </FooterLink>
          </FooterColumn>

          <FooterColumn title={t('company')}>
            <FooterLink href="/why-us/safety">{nav('why')}</FooterLink>
            <FooterLink href="/blog">{nav('blog')}</FooterLink>
            <FooterLink href="/find-booking">{nav('findBooking')}</FooterLink>
            <FooterLink href="/trade">{nav('trade')}</FooterLink>
            <FooterLink href="/contact">{nav('contact')}</FooterLink>
          </FooterColumn>

          <FooterColumn
            title={land('footer.contact')}
            className="min-[380px]:col-span-2 lg:col-span-1"
          >
            <FooterAnchor href={whatsappHref(settings)} external>
              {nav('whatsapp')}
            </FooterAnchor>
            <FooterAnchor href={`tel:${settings.contact.phone.replace(/[^\d+]/g, '')}`} dir="ltr">
              {settings.contact.phone}
            </FooterAnchor>
            <FooterAnchor href={`mailto:${settings.contact.email}`}>
              {settings.contact.email}
            </FooterAnchor>
            <li className="py-2 text-white/80">{address}</li>
            <li className="pt-3 lg:hidden">
              <Button asChild variant="whatsapp" size="lg" className="w-full">
                <a href={whatsappHref(settings)} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-5 w-5" aria-hidden />
                  {nav('chatWhatsapp')}
                </a>
              </Button>
            </li>
          </FooterColumn>
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-3 border-t border-white/15 pt-6">
          <CurrencySwitcher currency={currency} id="footer-currency" className="bg-surface" />
          <LanguageSwitch className="border border-white/20 text-white hover:bg-white/10" />
        </div>

        {licence.length ? (
          <p className="mt-6 text-xs leading-relaxed text-white/60">
            {licence.map(([key, message, value]) => (
              <span key={key} className="me-1">
                {t.rich(message, {
                  // LTR-isolated so numbers and punctuation stay intact inside Arabic text.
                  tok: (chunks) => <bdi dir="ltr">{chunks}</bdi>,
                  [key]: value,
                })}
              </span>
            ))}
          </p>
        ) : null}

        <div className="mt-4 flex flex-col gap-3 text-[13px] leading-normal text-white/60 md:flex-row md:items-center md:justify-between">
          <p>{t('rights', { year: new Date().getFullYear() })}</p>
          <ul className="flex flex-wrap gap-x-5">
            {LEGAL_SLUGS.map((slug) => (
              <li key={slug}>
                <Link
                  href={`/legal/${slug}`}
                  className="inline-flex min-h-11 items-center hover:text-white hover:underline"
                >
                  {legal(`${slug}Title`)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
