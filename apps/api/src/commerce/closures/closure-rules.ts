/** Which of the stored records close a tour's days. Pure. */

export interface ClosureRecord {
  productId: string | null;
  date: string;
  isClosed: boolean;
  reason?: string;
}

export interface Closed {
  reason?: string;
}

/** By date. A tour's own record wins over the all-tours one, open or closed. */
export function closedDatesOf(records: readonly ClosureRecord[]): Map<string, Closed> {
  const deciding = new Map<string, ClosureRecord>();
  for (const record of records) {
    const held = deciding.get(record.date);
    if (!held || held.productId === null) deciding.set(record.date, record);
  }
  return new Map(
    [...deciding]
      .filter(([, record]) => record.isClosed)
      .map(([date, { reason }]) => [date, reason ? { reason } : {}]),
  );
}

/** For many tours at once: whether a tour is closed on a date, its own record winning. */
export function closedCheck(records: readonly ClosureRecord[]) {
  const byTour = new Map(
    records.map((record) => [`${record.productId ?? ''}|${record.date}`, record.isClosed]),
  );
  return (productId: string, date: string): boolean =>
    byTour.get(`${productId}|${date}`) ?? byTour.get(`|${date}`) ?? false;
}
