import { setRequestLocale } from 'next-intl/server';
import { BookingDetailScreen } from '@/components/admin/bookings/detail/booking-detail-screen';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <BookingDetailScreen orderId={id} />;
}
