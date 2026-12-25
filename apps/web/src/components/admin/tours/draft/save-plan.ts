/**
 * What a save sends, worked out on the tour as just read. A list someone else has changed since it
 * was edited is left out: rows have no ids, so two versions of a list cannot be merged safely.
 * Pure.
 */
import {
  updateProductRequestSchema,
  type Product,
  type UpdateProductRequest,
} from '@safeadventures/shared';
import { withoutBlankRows } from './list-edits.ts';
import {
  changesOf,
  fieldErrorsOf,
  isSame,
  LIST_FIELDS,
  rebasedEdits,
  type DraftField,
  type FieldErrors,
  type TourEdits,
  type TourFroms,
} from './tour-changes.ts';

export interface SavePlan {
  /** Null when there is nothing to send, or what there is was refused. */
  request: UpdateProductRequest | null;
  errors: FieldErrors;
  /** Lists changed by someone else; their edits stay, unsaved. */
  conflicts: DraftField[];
  /** The edits that are saved once the request (if any) succeeds. */
  sent: DraftField[];
}

export function planSave(edits: TourEdits, froms: TourFroms, latest: Product): SavePlan {
  const cleaned = withoutBlankRows(edits);
  const conflicts: DraftField[] = LIST_FIELDS.filter(
    (field) =>
      field in edits &&
      !isSame(latest[field], froms[field]) &&
      !isSame(latest[field], cleaned[field]),
  );
  const sent = (Object.keys(edits) as DraftField[]).filter((field) => !conflicts.includes(field));
  const wanted = Object.fromEntries(sent.map((field) => [field, edits[field]]));
  const changes = changesOf(latest, withoutBlankRows(rebasedEdits(wanted, froms, latest)));
  if (Object.keys(changes).length === 0) return { request: null, errors: {}, conflicts, sent };
  const result = updateProductRequestSchema.safeParse({
    ...changes,
    updatedAt: latest.updatedAt,
  });
  if (!result.success) {
    return { request: null, errors: fieldErrorsOf(changes), conflicts, sent: [] };
  }
  return { request: result.data, errors: {}, conflicts, sent };
}
