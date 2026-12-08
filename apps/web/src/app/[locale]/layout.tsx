import { Inter, Noto_Sans_Arabic, Playfair_Display } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import { apiGet, sampleCategories } from '@/lib/catalog';
import { currentCurrency } from '@/lib/currency';
import { CookieBanner } from '@/components/cookie-banner';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { SiteSettingsProvider } from '@/components/site-settings';
import { getSiteSettings, pick } from '@/lib/site';
import '../globals.css';

const display = Playfair_Display({ subsets: ['latin'], variable: '--font-display' });
const body = Inter({ subsets: ['latin'], variable: '--font-body' });
const arabic = Noto_Sans_Arabic({ subsets: ['arabic'], variable: '--font-arabic' });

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
      className={`${display.variable} ${body.variable} ${arabic.variable}`}
    >
      <body>
        <NextIntlClientProvider messages={messages}>
          <SiteSettingsProvider value={settings}>
            {settings.announcement.enabled ? (
              <Announcement text={settings.announcement.text} locale={locale} />
            ) : null}
            <SiteHeader categories={navCategories} currency={currency} />
            <main id="content">{children}</main>
            <SiteFooter categories={navCategories} currency={currency} />
            <CookieBanner />
          </SiteSettingsProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

async function Announcement({
  text,
  locale,
}: {
  text: { en: string; ar: string };
  locale: string;
}) {
  const t = await getTranslations();
  return (
    <p className="bg-sand-100 px-4 py-2 text-center text-sm text-ink">
      {pick(text, locale, t('announcement'))}
    </p>
  );
}
