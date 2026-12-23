import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { apiGet, samplePosts } from '@/lib/catalog';
import { text } from '@/lib/locale';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('blog');
  const crumbs = await getTranslations('category.header');
  const posts =
    (await apiGet<
      { slug: string; title: { en: string; ar: string }; excerpt: { en: string; ar: string } }[]
    >('/v1/blog')) ?? samplePosts();
  return (
    <>
      <section className="border-b border-line bg-peach/60">
        <div className="mx-auto max-w-[1320px] px-5 pb-10 pt-5 sm:px-10 lg:pb-14 lg:pt-8">
          <nav aria-label={crumbs('breadcrumb')}>
            <ol className="flex gap-2 text-[12.5px] font-medium text-ink-muted lg:text-[13px]">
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
              <li aria-current="page" className="inline-flex items-center text-ink">
                {t('title')}
              </li>
            </ol>
          </nav>
          <h1 className="mt-3 text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink [text-wrap:balance] lg:text-[44px]">
            {t('title')}
          </h1>
          <p className="mt-3 max-w-[620px] text-[15px] leading-relaxed text-ink-muted lg:text-lg">
            {t('lead')}
          </p>
        </div>
      </section>
      <ul className="mx-auto grid max-w-[1320px] gap-5 px-5 py-12 sm:px-10 md:grid-cols-2 lg:grid-cols-3 lg:py-16">
        {posts.map((post) => (
          <li key={post.slug} className="min-w-0">
            <Link
              href={`/blog/${post.slug}`}
              className="flex h-full flex-col rounded-3xl bg-surface p-6 shadow-card ring-1 ring-line transition-shadow hover:bg-ivory"
            >
              <h2 className="text-xl font-extrabold leading-snug text-ink">
                {text(post.title, locale)}
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
                {text(post.excerpt, locale)}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
