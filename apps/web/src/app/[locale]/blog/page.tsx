import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { apiGet, samplePosts } from '@/lib/catalog';
import { text } from '@/lib/locale';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('blog');
  const posts =
    (await apiGet<
      { slug: string; title: { en: string; ar: string }; excerpt: { en: string; ar: string } }[]
    >('/v1/blog')) ?? samplePosts();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-5xl">{t('title')}</h1>
      <p className="mt-3 text-ink-muted">{t('lead')}</p>
      <ul className="mt-8 space-y-6">
        {posts.map((post) => (
          <li key={post.slug}>
            <Link href={`/blog/${post.slug}`} className="font-display text-3xl">
              {text(post.title, locale)}
            </Link>
            <p className="mt-2 text-ink-muted">{text(post.excerpt, locale)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
