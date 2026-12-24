/** What the draft of a tour differs in, and what the contract would refuse. Pure. */
import { updateProductRequestSchema, type Product } from '@safeadventures/shared';
import { draftStrings } from './strings.ts';

export type DraftField = keyof typeof draftStrings.fields;
export type TourEdits = Partial<Pick<Product, DraftField>>;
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

const isSame = (left: unknown, right: unknown) => canonical(left) === canonical(right);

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

export function changedFields(changes: TourEdits): DraftField[] {
  return FIELDS.filter((field) => field in changes);
}

/** A message for each field the contract refuses. Empty when there is nothing to send. */
export function fieldErrorsOf(changes: TourEdits): FieldErrors {
  if (changedFields(changes).length === 0) return {};
  const result = updateProductRequestSchema.safeParse(changes);
  if (result.success) return {};
  return Object.fromEntries(
    result.error.issues.flatMap(({ path }) => {
      const field = FIELDS.find((candidate) => candidate === path[0]);
      return field ? [[field, draftStrings.errors[field]]] : [];
    }),
  );
}
