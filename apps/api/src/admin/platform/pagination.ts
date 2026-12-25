import type { ListQuery } from '@safeadventures/shared';
import { DomainError } from './domain-error';

type Paging = Pick<ListQuery, 'page' | 'pageSize'>;

export function pageWindow({ page, pageSize }: Paging): { skip: number; limit: number } {
  return { skip: (page - 1) * pageSize, limit: pageSize };
}

export function pageOf<Item>(items: Item[], total: number, { page, pageSize }: Paging) {
  return { items, total, page, pageSize };
}

/**
 * The stored sort for a list query. `sortable` maps each name the contract offers to a stored
 * field; `_id` is added so equal values keep one order from page to page.
 */
export function sortBy(
  sort: string | undefined,
  sortable: Record<string, string>,
  fallback: string,
): Record<string, 1 | -1> {
  const wanted = sort ?? fallback;
  const direction = wanted.startsWith('-') ? -1 : 1;
  const name = wanted.replace(/^-/, '');
  if (!Object.hasOwn(sortable, name)) {
    throw new DomainError(400, 'VALIDATION_FAILED', [{ path: 'sort', message: 'Unknown field' }]);
  }
  return { [sortable[name]]: direction, _id: direction };
}

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A search for the typed text anywhere, ignoring case. The query schema caps its length. */
export const containing = (text: string) => new RegExp(literal(text), 'i');

/** Anchored and case-sensitive, so an index on the field is used. */
export const startingWith = (text: string) => new RegExp(`^${literal(text)}`);
