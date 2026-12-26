import { setRequestLocale } from 'next-intl/server';
import { CalendarScreen } from '@/components/admin/calendar/calendar-screen';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <CalendarScreen />;
}
