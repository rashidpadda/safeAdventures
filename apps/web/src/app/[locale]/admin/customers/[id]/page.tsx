import { setRequestLocale } from 'next-intl/server';
import { CustomerScreen } from '@/components/admin/customers/customer-screen';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <CustomerScreen customerId={id} />;
}
