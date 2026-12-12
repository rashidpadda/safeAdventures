import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ProductView } from '@/components/product-view';
import { apiGet, sampleDetail, type Detail } from '@/lib/catalog';
import { currentCurrency } from '@/lib/currency';
import { text } from '@/lib/locale';

export async function generateStaticParams() {
  return sampleDetail.length
    ? (await import('@safeadventures/shared')).seedProducts.map((product) => ({
        category: product.categorySlug,
        slug: product.slug,
      }))
    : [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const product = (await apiGet<Detail>(`/v1/catalog/products/${slug}`)) ?? sampleDetail(slug);
  if (!product) return {};
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  return {
    title: text(product.seoTitle, locale),
    description: text(product.seoDescription, locale),
    alternates: {
      canonical: `/${locale}/${product.categorySlug}/${product.slug}`,
      languages: {
        en: `/en/${product.categorySlug}/${product.slug}`,
        ar: `/ar/${product.categorySlug}/${product.slug}`,
      },
    },
    openGraph: { url: `${site}/${locale}/${product.categorySlug}/${product.slug}` },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; category: string; slug: string }>;
}) {
  const { locale, category, slug } = await params;
  setRequestLocale(locale);
  const product = (await apiGet<Detail>(`/v1/catalog/products/${slug}`)) ?? sampleDetail(slug);
  if (!product || product.categorySlug !== category) notFound();
  const currency = await currentCurrency();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TouristTrip',
    name: text(product.title, locale),
    description: text(product.summary, locale),
    touristType: text(product.categoryName, locale),
    offers: {
      '@type': 'Offer',
      priceCurrency: 'AED',
      price: `${Math.trunc(product.fromPriceMinor / 100)}.${String(Math.abs(product.fromPriceMinor) % 100).padStart(2, '0')}`,
      availability: 'https://schema.org/InStock',
    },
    // Only rated products carry a rating; an empty one is invalid structured data.
    ...(product.ratingCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: product.ratingAvg,
            reviewCount: product.ratingCount,
          },
        }
      : {}),
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductView product={product} locale={locale} currency={currency} />
    </>
  );
}
