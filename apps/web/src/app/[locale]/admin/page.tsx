import { setRequestLocale } from 'next-intl/server';
import { DashboardScreen } from '@/components/admin/dashboard/dashboard-screen';
import { redirect } from '@/i18n/routing';
import { bookingsPath, moduleSource } from '@/lib/admin-api/registry';

/** The dashboard takes this address only once it has data; until then it leads to bookings. */
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const source = moduleSource('dashboard');
  if (source === 'mock' || source === 'live') return <DashboardScreen />;
  redirect({ href: bookingsPath(), locale });
}
