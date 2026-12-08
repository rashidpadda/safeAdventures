import type { Localized } from '@safeadventures/shared';

export function text(value: Localized | undefined, locale: string): string {
  if (!value) return '';
  return locale === 'ar' ? value.ar : value.en;
}
