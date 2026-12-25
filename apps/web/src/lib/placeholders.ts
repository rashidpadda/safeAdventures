/**
 * Unknown business data is written as a bracket token until the owner supplies the real value, and
 * anything still holding a token is not rendered.
 */
export type PlaceholderKey = 'licence' | 'dtcm' | 'trn' | 'address';

/**
 * TODO(owner): put each real value here. While it is null, nothing that needs it is rendered
 * (the same pattern as `LEGAL_UPDATED`).
 */
export const BUSINESS_VALUES: Record<PlaceholderKey, string | null> = {
  licence: null,
  dtcm: null,
  trn: null,
  address: null,
};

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
export function businessValue(
  key: PlaceholderKey,
  value: string | null = BUSINESS_VALUES[key],
): string | null {
  const text = value?.trim();
  return text && !hasToken(text) ? text : null;
}
