import { setRequestLocale } from 'next-intl/server';
import { TeamScreen } from '@/components/admin/team/team-screen';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <TeamScreen />;
}
