import { setRequestLocale } from 'next-intl/server';
import { PartnersRoute } from '@/components/admin/partners/partners-route';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PartnersRoute />;
}
