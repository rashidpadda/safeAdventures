/**
 * Legal pages. The text of each page is the existing short message (`legal.<key>Body`), shown in
 * the new long-form layout; the board's longer legal text is NOT used until the owner approves it
 * (Q31), at which point it replaces the body here, content only.
 */
export const LEGAL_PAGES = [
  { slug: 'terms', key: 'terms' },
  { slug: 'privacy', key: 'privacy' },
  { slug: 'cookies', key: 'cookies' },
  { slug: 'cancellation', key: 'cancellation' },
  { slug: 'guidelines', key: 'guidelines' },
] as const;

export type LegalSlug = (typeof LEGAL_PAGES)[number]['slug'];

export function legalPage(slug: string) {
  return LEGAL_PAGES.find((page) => page.slug === slug) ?? null;
}

/** "Last updated" on every legal page (ISO date); change it here when any of the texts change. */
export const LEGAL_UPDATED = '2026-12-01';
