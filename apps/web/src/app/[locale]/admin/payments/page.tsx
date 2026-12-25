import { setRequestLocale } from 'next-intl/server';
import { PaymentsRoute } from '@/components/admin/payments/payments-route';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PaymentsRoute />;
}
