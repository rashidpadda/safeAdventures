/** A table inside a long-form page; it scrolls inside its own container on small screens. */
export interface LongFormTable {
  head: string[];
  rows: string[][];
}

/** One numbered block of a long-form page, already in the visitor's language. */
export interface LongFormSection {
  /** Anchor id; also what the "On this page" list links to. */
  id: string;
  /** Without a title the block is plain body text and gets no entry in the contents list. */
  title?: string;
  paragraphs: string[];
  bullets?: string[];
  table?: LongFormTable;
}

export interface LongFormContent {
  title: string;
  /** The "In short" callout; hidden when empty. */
  inShort?: string[];
  sections: LongFormSection[];
}

const WORDS_PER_MINUTE = 200;

/** All the text a visitor reads on the page. */
export function plainText(content: LongFormContent): string {
  const parts: string[] = [...(content.inShort ?? [])];
  for (const section of content.sections) {
    if (section.title) parts.push(section.title);
    parts.push(...section.paragraphs, ...(section.bullets ?? []));
    if (section.table) parts.push(...section.table.head, ...section.table.rows.flat());
  }
  return parts.join(' ');
}

/** Whole minutes to read the page, never below 1. */
export function readMinutes(content: LongFormContent): number {
  const words = plainText(content).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

/** Entries of the contents list: the titled sections, numbered in order. */
export function tocEntries(content: LongFormContent): { id: string; title: string; n: number }[] {
  return content.sections
    .filter((section): section is LongFormSection & { title: string } => Boolean(section.title))
    .map((section, index) => ({ id: section.id, title: section.title, n: index + 1 }));
}

/**
 * The section being read: the last one whose top has passed `offset` pixels from the top of the
 * viewport. Before any has passed, the first one counts. `tops` must be in page order.
 */
export function activeSectionId(
  tops: { id: string; top: number }[],
  offset: number,
): string | null {
  if (tops.length === 0) return null;
  let active = tops[0].id;
  for (const entry of tops) {
    if (entry.top <= offset) active = entry.id;
  }
  return active;
}
