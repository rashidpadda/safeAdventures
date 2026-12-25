import { setRequestLocale } from 'next-intl/server';
import { JournalTab } from '@/components/admin-journal';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <JournalTab />;
}
