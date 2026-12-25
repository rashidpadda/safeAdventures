import { setRequestLocale } from 'next-intl/server';
import { ToursScreen } from '@/components/admin/tours/tours-screen';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ToursScreen />;
}
