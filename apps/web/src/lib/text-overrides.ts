import { isSafeMessage, type Localized } from '@safeadventures/shared';

type Messages = { [key: string]: string | Messages };

/**
 * Applies the wording edited in the admin on top of the built-in messages.
 * Only existing text keys are replaced, and only when the placeholders still match.
 */
export function applyTextOverrides(
  messages: Messages,
  overrides: Record<string, Localized>,
  locale: string,
): Messages {
  const entries = Object.entries(overrides);
  if (!entries.length) return messages;
  const out = structuredClone(messages);
  for (const [path, value] of entries) {
    const text = (locale === 'ar' ? value.ar : value.en)?.trim();
    if (!text) continue;
    const parts = path.split('.');
    const last = parts.pop()!;
    let node: Messages | undefined = out;
    for (const part of parts) {
      const next: string | Messages | undefined = node[part];
      node = typeof next === 'object' ? next : undefined;
      if (!node) break;
    }
    const original = node?.[last];
    if (node && typeof original === 'string' && isSafeMessage(original, text)) node[last] = text;
  }
  return out;
}

/** Every text entry as "path → message", for the admin text editor. */
export function flattenMessages(messages: Messages, prefix = ''): [string, string][] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value] as [string, string]]
      : flattenMessages(value, `${prefix}${key}.`),
  );
}
