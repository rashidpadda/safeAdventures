import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { Hero } from '@/components/hero';
import { NewsletterForm } from '@/components/newsletter-form';
import { ProductCard } from '@/components/product-card';
import { apiGet, sampleCards, sampleCategories, type Card } from '@/lib/catalog';
import { currentCurrency } from '@/lib/currency';
import { text } from '@/lib/locale';

async function featured(group: string): Promise<{ items: Card[]; sample: boolean }> {
  const live = await apiGet<{ items: Card[] }>(`/v1/catalog/products?featured=${group}&pageSize=8`);
  if (live) return { items: live.items, sample: false };
  return { items: sampleCards().filter((item) => item.featuredGroup === group), sample: true };
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const currency = await currentCurrency();
  const [desert, attractions, tours, categories] = await Promise.all([
    featured('desert'),
    featured('attractions'),
    featured('tours'),
    apiGet<
      { slug: string; name: { en: string; ar: string }; description: { en: string; ar: string } }[]
    >('/v1/catalog/categories'),
  ]);
  const tiles = (categories ?? sampleCategories()).slice(0, 8);
  const sample = desert.sample;
  return (
    <div>
      {sample ? (
        <p className="bg-brand-50 px-4 py-2 text-center text-sm text-brand-700">{t('sample')}</p>
      ) : null}
      <Hero />
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="font-display text-4xl">{t('categories')}</h2>
        <p className="mt-2 max-w-2xl text-ink-muted">{t('categoriesLead')}</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map((category) => (
            <Link
              key={category.slug}
              href={`/${category.slug}`}
              className="rounded-3xl border border-sand-300 bg-white p-5 shadow-card"
            >
              <h3 className="font-display text-2xl">{text(category.name, locale)}</h3>
              <p className="mt-2 text-sm text-ink-muted">{text(category.description, locale)}</p>
            </Link>
          ))}
        </div>
      </section>
      <Rail
        title={t('desert')}
        lead={t('desertLead')}
        items={desert.items}
        locale={locale}
        currency={currency}
      />
      <Rail
        title={t('attractions')}
        lead={t('attractionsLead')}
        items={attractions.items}
        locale={locale}
        currency={currency}
      />
      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-8 md:grid-cols-2">
        <Link href="/city-tours" className="rounded-[2rem] bg-brand-500 p-8 text-white">
          <h2 className="font-display text-4xl">{t('promoToursCta')}</h2>
          <p className="mt-3 max-w-md text-brand-50">{t('promoTours')}</p>
        </Link>
        <Link href="/desert-experiences" className="rounded-[2rem] bg-sand-100 p-8 text-ink">
          <h2 className="font-display text-4xl">{t('promoDesertCta')}</h2>
          <p className="mt-3 max-w-md text-ink-muted">{t('promoDesert')}</p>
        </Link>
      </section>
      <Rail
        title={t('tours')}
        lead={t('toursLead')}
        items={tours.items}
        locale={locale}
        currency={currency}
      />
      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="font-display text-4xl">{t('gallery')}</h2>
        <p className="mt-2 text-ink-muted">{t('galleryLead')}</p>
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {['dunes', 'dhow', 'oasis', 'lagoon'].map((kind) => (
            <div key={kind} className="aspect-square overflow-hidden rounded-3xl">
              <div className="h-full w-full bg-[linear-gradient(160deg,var(--brand-700),var(--sand-100))]" />
            </div>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-3xl px-4 py-12">
        <h2 className="font-display text-4xl">{t('newsletter')}</h2>
        <p className="mt-2 text-ink-muted">{t('newsletterLead')}</p>
        <div className="mt-4">
          <NewsletterForm />
        </div>
      </section>
    </div>
  );
}

function Rail({
  title,
  lead,
  items,
  locale,
  currency,
}: {
  title: string;
  lead: string;
  items: Card[];
  locale: string;
  currency: Awaited<ReturnType<typeof currentCurrency>>;
}) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-8">
      <h2 className="font-display text-4xl">{title}</h2>
      <p className="mt-2 text-ink-muted">{lead}</p>
      <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <ProductCard key={item.slug} product={item} locale={locale} currency={currency} />
        ))}
      </div>
    </section>
  );
}
