import { setRequestLocale } from 'next-intl/server';
import { CustomersRoute } from '@/components/admin/customers/customers-route';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <CustomersRoute />;
}
