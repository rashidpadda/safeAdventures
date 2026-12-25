import { setRequestLocale } from 'next-intl/server';
import { TeamRoute } from '@/components/admin/team/team-route';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <TeamRoute />;
}
