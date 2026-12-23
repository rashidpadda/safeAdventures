import { setRequestLocale } from 'next-intl/server';
import { WishlistView } from '@/components/wishlist-view';
import { allPages } from '@/lib/all-pages';
import { apiGet, sampleCards } from '@/lib/catalog';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  // The whole catalog: a saved trip must not disappear because it is far down the list.
  const live = await allPages((page) =>
    apiGet<{
      items: { slug: string; categorySlug: string; title: { en: string; ar: string } }[];
      total: number;
    }>(`/v1/catalog/products?pageSize=60&page=${page}`),
  );
  const products = live ?? sampleCards();
  return <WishlistView products={products} />;
}
