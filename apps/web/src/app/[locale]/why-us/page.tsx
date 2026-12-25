import { redirect } from 'next/navigation';

/** /why-us has no page of its own: Safety is the first tab. */
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect(`/${locale}/why-us/safety`);
}
