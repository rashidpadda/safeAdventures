import { setRequestLocale } from 'next-intl/server';
import { PromosRoute } from '@/components/admin/promos/promos-route';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PromosRoute />;
}
