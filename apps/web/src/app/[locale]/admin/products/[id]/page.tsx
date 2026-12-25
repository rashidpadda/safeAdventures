import { setRequestLocale } from 'next-intl/server';
import { TourDetailRoute } from '@/components/admin/tours/detail/tour-detail-route';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <TourDetailRoute productId={id} />;
}
