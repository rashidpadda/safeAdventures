import { setRequestLocale } from 'next-intl/server';
import { CalendarRoute } from '@/components/admin/calendar/calendar-route';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <CalendarRoute />;
}
