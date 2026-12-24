import { setRequestLocale } from 'next-intl/server';
import { BookingDetailRoute } from '@/components/admin/bookings/detail/booking-detail-route';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <BookingDetailRoute orderId={id} />;
}
