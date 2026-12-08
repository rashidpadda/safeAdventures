import type { MetadataRoute } from 'next';
import { seedCategories, seedPosts, seedProducts } from '@safeadventures/shared';

export default function sitemap(): MetadataRoute.Sitemap {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const paths = [
    '',
    '/blog',
    '/contact',
    '/trade',
    '/events',
    '/passes',
    '/find-booking',
    ...seedCategories.map((category) => `/${category.slug}`),
    ...seedProducts.map((product) => `/${product.categorySlug}/${product.slug}`),
    ...seedPosts.map((post) => `/blog/${post.slug}`),
    ...['safety', 'culture', 'nature', 'innovation', 'partners'].map((topic) => `/why-us/${topic}`),
    ...['terms', 'privacy', 'cookies', 'cancellation', 'guidelines'].map(
      (slug) => `/legal/${slug}`,
    ),
  ];
  return paths.flatMap((path) => [
    {
      url: `${site}/en${path}`,
      alternates: { languages: { en: `${site}/en${path}`, ar: `${site}/ar${path}` } },
    },
    { url: `${site}/ar${path}` },
  ]);
}
