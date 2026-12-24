import { setRequestLocale } from 'next-intl/server';
import { SettingsRoute } from '@/components/admin/settings/business/settings-route';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <SettingsRoute />;
}
