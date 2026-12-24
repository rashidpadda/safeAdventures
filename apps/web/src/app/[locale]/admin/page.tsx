import { setRequestLocale } from 'next-intl/server';
import { redirect } from '@/i18n/routing';
import { bookingsPath } from '@/lib/admin-api/registry';

/** The dashboard takes this address once it exists (task U7). */
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  redirect({ href: bookingsPath(), locale });
}
