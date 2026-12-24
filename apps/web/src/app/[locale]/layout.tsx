import { IBM_Plex_Sans_Arabic, Plus_Jakarta_Sans } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import { apiGet, sampleCategories } from '@/lib/catalog';
import { currentCurrency } from '@/lib/currency';
import { ContentLandmark } from '@/components/content-landmark';
import { CookieBanner } from '@/components/cookie-banner';
import { FloatingWhatsApp } from '@/components/landing/effects';
import { WishlistNotice } from '@/components/wishlist-notice';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { StorefrontOnly } from '@/components/storefront-only';
import { TopBar } from '@/components/top-bar';
import { SiteSettingsProvider } from '@/components/site-settings';
import { getSiteSettings } from '@/lib/site';
import '../globals.css';

const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});
const arabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-arabic',
  display: 'swap',
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return {
    title: t('title'),
    description: t('description'),
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as 'en' | 'ar')) notFound();
  setRequestLocale(locale);
  const messages = await getMessages();
  const [currency, categories, settings] = await Promise.all([
    currentCurrency(),
    apiGet<{ slug: string; group: string; name: { en: string; ar: string } }[]>(
      '/v1/catalog/categories',
    ),
    getSiteSettings(),
  ]);
  const navCategories = categories ?? sampleCategories();
  return (
    <html
      lang={locale}
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      className={`${sans.variable} ${arabic.variable}`}
    >
      <body>
        <NextIntlClientProvider messages={messages}>
          <SiteSettingsProvider value={settings}>
            <StorefrontOnly>
              <TopBar announcement={settings.announcement} locale={locale} />
              <SiteHeader categories={navCategories} currency={currency} />
            </StorefrontOnly>
            <ContentLandmark>{children}</ContentLandmark>
            <StorefrontOnly>
              <SiteFooter categories={navCategories} currency={currency} />
              <CookieBanner />
              <FloatingWhatsApp />
              <WishlistNotice />
            </StorefrontOnly>
          </SiteSettingsProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
