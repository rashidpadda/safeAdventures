/** Changing the rows of a tour's lists. Pure. */
import type { TourEdits } from './tour-changes.ts';

export const replacedAt = <Row>(rows: readonly Row[], index: number, row: Row) =>
  rows.map((current, position) => (position === index ? row : current));

export const without = <Row>(rows: readonly Row[], index: number) =>
  rows.filter((_row, position) => position !== index);

/** Moves a row one place up (-1) or down (1); at an end nothing moves. */
export function movedBy<Row>(rows: readonly Row[], index: number, step: -1 | 1): Row[] {
  const next = [...rows];
  const [row] = next.splice(index, 1);
  if (row === undefined || index + step < 0 || index + step >= rows.length) return [...rows];
  next.splice(index + step, 0, row);
  return next;
}

/** True when nothing is written in the value, in any language. */
const isBlank = (value: unknown): boolean =>
  typeof value === 'string'
    ? value.trim() === ''
    : typeof value === 'object' && value !== null && Object.values(value).every(isBlank);

/** The website would show an empty row as an empty bullet, so blank ones are left out. */
export function withoutBlankRows(changes: TourEdits): TourEdits {
  return Object.fromEntries(
    Object.entries(changes).map(([field, value]) => [
      field,
      Array.isArray(value) && field !== 'badges' ? value.filter((row) => !isBlank(row)) : value,
    ]),
  );
}
