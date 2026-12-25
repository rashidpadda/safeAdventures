/**
 * What orders from before the refund ledger gave back (P5): a refunded payment counts in full. A
 * part refund is only in the cancel's note; staff notes are signed with an email, so theirs are
 * not read.
 */
export interface StoredNote {
  at?: string;
  text: string;
  author: string;
}

/** The note a cancel writes. */
const REFUND_NOTE = /^Refund (\d+)$/;
/** The note a late payment writes. */
const LATE_NOTE = /^Late payment refunded /;

const bySystem = (note: StoredNote) => !note.author.includes('@');

export function notedRefundMinor(notes: readonly StoredNote[]): number {
  return notes
    .filter(bySystem)
    .reduce((sum, note) => sum + Number(REFUND_NOTE.exec(note.text)?.[1] ?? 0), 0);
}

export function returnedMinorOf(
  payment: { status: string; amountMinor: number },
  notedMinor: number,
): number {
  return payment.status === 'refunded'
    ? payment.amountMinor
    : Math.min(notedMinor, payment.amountMinor);
}

/** When the latest refund was noted, if any note says. */
export function notedRefundDate(notes: readonly StoredNote[]): Date | undefined {
  const times = notes
    .filter((note) => bySystem(note) && (REFUND_NOTE.test(note.text) || LATE_NOTE.test(note.text)))
    .map((note) => Date.parse(note.at ?? ''))
    .filter((time) => !Number.isNaN(time));
  return times.length > 0 ? new Date(Math.max(...times)) : undefined;
}
