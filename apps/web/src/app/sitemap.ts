import type { MetadataRoute } from 'next';
import { LEGAL_PAGES } from '@/content/pages/legal';
import { WHY_US_TOPICS } from '@/content/pages/why-us';
import { seedCategories, seedPosts, seedProducts } from '@safeadventures/shared';

export default function sitemap(): MetadataRoute.Sitemap {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const paths = [
    '',
    '/blog',
    '/contact',
    '/trade',
    '/find-booking',
    ...seedCategories.map((category) => `/${category.slug}`),
    ...seedProducts.map((product) => `/${product.categorySlug}/${product.slug}`),
    ...seedPosts.map((post) => `/blog/${post.slug}`),
    ...WHY_US_TOPICS.map((topic) => `/why-us/${topic}`),
    ...LEGAL_PAGES.map((page) => `/legal/${page.slug}`),
  ];
  return paths.flatMap((path) => [
    {
      url: `${site}/en${path}`,
      alternates: { languages: { en: `${site}/en${path}`, ar: `${site}/ar${path}` } },
    },
    { url: `${site}/ar${path}` },
  ]);
}
