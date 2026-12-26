import { setRequestLocale } from 'next-intl/server';
import { SettingsScreen } from '@/components/admin/settings/business/settings-screen';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <SettingsScreen />;
}
