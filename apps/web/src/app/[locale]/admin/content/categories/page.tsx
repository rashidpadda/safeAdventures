import { setRequestLocale } from 'next-intl/server';
import { CategoriesPanel } from '@/components/admin/categories/categories-panel';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <CategoriesPanel />;
}
