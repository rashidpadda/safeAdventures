import { setRequestLocale } from 'next-intl/server';
import { WebsiteTextTab } from '@/components/admin-text';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <WebsiteTextTab />;
}
