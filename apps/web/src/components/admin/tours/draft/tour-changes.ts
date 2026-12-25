/** What the draft of a tour differs in, and what the contract would refuse. Pure. */
import { ENGLISH_NEEDED, updateProductRequestSchema, type Product } from '@safeadventures/shared';
import { rebased } from './rebased.ts';
import { draftStrings } from './strings.ts';

export type DraftField = keyof typeof draftStrings.fields;
export type TourEdits = Partial<Pick<Product, DraftField>>;
/** What each edited field held when it was typed over. */
export type TourFroms = TourEdits;
export type FieldErrors = Partial<Record<DraftField, string>>;

const FIELDS = Object.keys(draftStrings.fields) as DraftField[];

/** The same values, whatever order an object's keys were written in. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) =>
    inner && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => a.localeCompare(b)))
      : inner,
  );
}

export const isSame = (left: unknown, right: unknown) => canonical(left) === canonical(right);

/** The lists of a tour. Each is saved whole, and only over the version it was edited from. */
export const LIST_FIELDS = [
  'highlights',
  'inclusions',
  'exclusions',
  'importantInfo',
  'whatToBring',
  'pickupZones',
  'itinerary',
  'faqs',
] as const;

/** Only the edited values that differ from the saved tour, in the order of the screen. */
export function changesOf(tour: Product, edits: TourEdits): TourEdits {
  return Object.fromEntries(
    FIELDS.filter((field) => field in edits && !isSame(edits[field], tour[field])).map((field) => [
      field,
      edits[field],
    ]),
  );
}

/** Adds one change to the edits; a value put back to the saved one is forgotten. */
export function withField<Field extends DraftField>(
  tour: Product,
  edits: TourEdits,
  field: Field,
  value: Product[Field],
): TourEdits {
  const next: TourEdits = { ...edits, [field]: value };
  if (isSame(value, tour[field])) delete next[field];
  return next;
}

/** The edits as they apply to this read of the tour (see `rebased`). */
export function rebasedEdits(edits: TourEdits, froms: TourFroms, tour: Product): TourEdits {
  return Object.fromEntries(
    FIELDS.filter((field) => field in edits).map((field) => {
      const from = field in froms ? froms[field] : tour[field];
      return [field, rebased<unknown>(edits[field], from, tour[field])];
    }),
  );
}

/**
 * The versions the edits stand on, after `field` is typed in. A single value moves on to the latest
 * read; an edited list stays on the one it started from, so another person's change to it is seen.
 */
export function fromsAfter(
  edits: TourEdits,
  froms: TourFroms,
  field: DraftField,
  tour: Product,
): TourFroms {
  const isList = (key: DraftField) => LIST_FIELDS.some((list) => list === key);
  return Object.fromEntries(
    [...new Set([...changedFields(edits), field])].map((key) => [
      key,
      isList(key) && key in edits ? froms[key] : tour[key],
    ]),
  );
}

export function changedFields(changes: TourEdits): DraftField[] {
  return FIELDS.filter((field) => field in changes);
}

/** A message for each field the contract refuses. Empty when there is nothing to send. */
export function fieldErrorsOf(changes: TourEdits): FieldErrors {
  if (changedFields(changes).length === 0) return {};
  const result = updateProductRequestSchema.safeParse(changes);
  if (result.success) return {};
  // The first problem of a field is shown, so the reversed list lets it win.
  return Object.fromEntries(
    [...result.error.issues].reverse().flatMap(({ path, message }) => {
      const field = FIELDS.find((candidate) => candidate === path[0]);
      if (!field) return [];
      const isOrphan = message === ENGLISH_NEEDED;
      const words = isOrphan
        ? draftStrings.englishNeeded(draftStrings.fields[field])
        : draftStrings.errors[field];
      return [[field, words]];
    }),
  );
}
