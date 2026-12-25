import { setRequestLocale } from 'next-intl/server';
import { HomeContentTab } from '@/components/admin-home-content';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <HomeContentTab />;
}
