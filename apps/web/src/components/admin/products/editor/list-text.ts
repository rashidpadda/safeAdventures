import type { LocalizedText } from '../../catalog-types';

export function toLines(list: LocalizedText[], language: 'en' | 'ar'): string {
  return list.map((item) => item[language]).join('\n');
}

/** Pairs line n of the English box with line n of the Arabic box. */
export function fromLines(en: string, ar: string): LocalizedText[] {
  const left = en.split('\n');
  const right = ar.split('\n');
  return Array.from({ length: Math.max(left.length, right.length) }, (_, index) => ({
    en: (left[index] ?? '').trim(),
    ar: (right[index] ?? '').trim(),
  })).filter((item) => item.en || item.ar);
}
