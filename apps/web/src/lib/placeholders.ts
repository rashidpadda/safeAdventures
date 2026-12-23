/**
 * Unknown business data is written as a bracket token until the owner supplies the real value.
 * Every place that shows a licence number, TRN or address goes through `placeholder()`, so the
 * tokens can be replaced in one place (later: from site settings).
 */
export const PLACEHOLDER_TOKENS = {
  licence: '[LICENCE NO.]',
  dtcm: '[DTCM NO.]',
  trn: '[TRN]',
  address: '[OFFICE ADDRESS]',
} as const;

export type PlaceholderKey = keyof typeof PLACEHOLDER_TOKENS;

/** The real value when one is set (non-blank), otherwise the bracket token. */
export function placeholder(key: PlaceholderKey, value?: string | null): string {
  const text = value?.trim();
  return text ? text : PLACEHOLDER_TOKENS[key];
}

/** True when the text is still one of the bracket tokens. */
export function isPlaceholder(text: string): boolean {
  return (Object.values(PLACEHOLDER_TOKENS) as string[]).includes(text.trim());
}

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
