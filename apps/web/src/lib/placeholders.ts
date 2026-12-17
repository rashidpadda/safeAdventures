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
