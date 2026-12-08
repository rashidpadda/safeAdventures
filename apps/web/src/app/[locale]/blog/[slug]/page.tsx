import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { apiGet, samplePosts } from '@/lib/catalog';
import { text } from '@/lib/locale';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const post =
    (await apiGet<{ title: { en: string; ar: string }; body: { en: string; ar: string } }>(
      `/v1/blog/${slug}`,
    )) ?? samplePosts().find((item) => item.slug === slug);
  if (!post) notFound();
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-5xl">{text(post.title, locale)}</h1>
      <p className="mt-6 text-lg leading-8">{text(post.body, locale)}</p>
    </article>
  );
}
