import type { BusinessSettings } from '@safeadventures/shared';

/**
 * Unknown business data is written as a bracket token until the owner supplies the real value, and
 * anything still holding a token is not rendered.
 */
/** True when the text still holds a bracket token such as [RATING] anywhere in it. */
export function hasToken(text: string): boolean {
  return /\[[A-Z][A-Z .]*\]/.test(text);
}

/** The text without the sentences that still hold a bracket token (may be empty). */
export function withoutTokenSentences(text: string): string {
  return text
    .split(/(?<=[.!?؟])\s+/)
    .filter((sentence) => !hasToken(sentence))
    .join(' ');
}

/** The real value of a business field, or null while there is none to show. */
export function businessValue(value: string): string | null {
  const text = value.trim();
  return text && !hasToken(text) ? text : null;
}

/** The licence details the owner has filled in; anything left empty is not shown. */
export function licenceDetailsOf(business: BusinessSettings, locale: string) {
  const address = business.registeredAddress;
  return {
    dtcm: businessValue(business.dtcmNo),
    trn: businessValue(business.taxRegistrationNo),
    address: businessValue(locale === 'ar' ? address.ar : address.en),
  };
}
