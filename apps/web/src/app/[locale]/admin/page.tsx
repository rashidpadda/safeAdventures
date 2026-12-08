import { setRequestLocale } from 'next-intl/server';
import { AdminConsole } from '@/components/admin-console';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AdminConsole />;
}
