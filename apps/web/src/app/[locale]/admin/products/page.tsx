import { setRequestLocale } from 'next-intl/server';
import { ProductList } from '@/components/admin/products/product-list';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ProductList />;
}
