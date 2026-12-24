import { setRequestLocale } from 'next-intl/server';
import { ToursRoute } from '@/components/admin/tours/tours-route';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ToursRoute />;
}
