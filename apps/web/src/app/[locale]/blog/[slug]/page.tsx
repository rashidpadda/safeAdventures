import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/routing';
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
  const blog = await getTranslations('blog');
  const crumbs = await getTranslations('category.header');
  return (
    <article>
      <header className="border-b border-line bg-peach/60">
        <div className="mx-auto max-w-3xl px-5 pb-10 pt-5 sm:px-10 lg:pb-14 lg:pt-8">
          <nav aria-label={crumbs('breadcrumb')}>
            <ol className="flex flex-wrap gap-2 text-[12.5px] font-medium text-ink-muted lg:text-[13px]">
              <li>
                <Link
                  href="/"
                  className="inline-flex min-h-11 min-w-11 items-center hover:underline"
                >
                  {crumbs('home')}
                </Link>
              </li>
              <li aria-hidden className="inline-flex items-center">
                /
              </li>
              <li>
                <Link
                  href="/blog"
                  className="inline-flex min-h-11 min-w-11 items-center hover:underline"
                >
                  {blog('title')}
                </Link>
              </li>
            </ol>
          </nav>
          <h1 className="mt-3 text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink [text-wrap:balance] lg:text-[44px]">
            {text(post.title, locale)}
          </h1>
        </div>
      </header>
      <p className="mx-auto max-w-3xl px-5 py-12 text-lg leading-[1.75] text-ink sm:px-10">
        {text(post.body, locale)}
      </p>
    </article>
  );
}
