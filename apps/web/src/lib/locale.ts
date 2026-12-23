import type { Localized } from '@safeadventures/shared';

export function text(value: Localized | undefined, locale: string): string {
  if (!value) return '';
  return locale === 'ar' ? value.ar : value.en;
}

/** Joins short facts ("2 adults, 1 child") with the locale's own separator, not a Latin comma. */
export function listText(items: string[], locale: string): string {
  return new Intl.ListFormat(locale, { type: 'unit', style: 'short' }).format(items);
}
