import { setRequestLocale } from 'next-intl/server';
import { TourDetailScreen } from '@/components/admin/tours/detail/tour-detail-screen';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <TourDetailScreen productId={id} />;
}
