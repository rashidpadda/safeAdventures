import { setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';
import { BookingsScreen } from '@/components/admin/bookings/bookings-screen';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  // The filters are read from the address, which needs this boundary.
  return (
    <Suspense>
      <BookingsScreen />
    </Suspense>
  );
}
