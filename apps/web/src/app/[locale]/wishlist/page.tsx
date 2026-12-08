import { setRequestLocale } from 'next-intl/server';
import { WishlistView } from '@/components/account-panels';
import { apiGet, sampleCards } from '@/lib/catalog';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const live = await apiGet<{
    items: { slug: string; categorySlug: string; title: { en: string; ar: string } }[];
  }>('/v1/catalog/products?pageSize=24');
  const products = live?.items ?? sampleCards();
  return <WishlistView products={products} />;
}
