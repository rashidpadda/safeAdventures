/** Which page numbers a pager shows. Pure, so it is unit tested without React. */
export type PageItem = number | 'gap';

export function pageRange(page: number, pageSize: number, total: number) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  // A list can shrink under the reader: show the last page rather than an impossible range.
  const shown = Math.min(Math.max(1, page), pageCount);
  const first = total === 0 ? 0 : (shown - 1) * pageSize + 1;
  const last = Math.min(total, shown * pageSize);
  return { first, last, pageCount, page: shown };
}

/** First page, last page and the current page with its neighbours; longer jumps become a gap. */
export function pageItems(page: number, pageCount: number): PageItem[] {
  const nearStart = page <= 1 ? 3 : page + 1;
  const nearEnd = page >= pageCount ? pageCount - 2 : page - 1;
  const wanted = new Set([1, pageCount, page, nearStart, nearEnd]);
  const numbers = [...wanted]
    .filter((number) => number >= 1 && number <= pageCount)
    .sort((left, right) => left - right);

  const items: PageItem[] = [];
  let previous = 0;
  for (const number of numbers) {
    // A single missing page is shown as itself: an ellipsis would take the same room.
    if (number - previous === 2) items.push(number - 1);
    else if (number - previous > 2) items.push('gap');
    items.push(number);
    previous = number;
  }
  return items;
}
