/**
 * The payments CSV, sample data and API alike. Money going back counts against the sum; money
 * never taken has no VAT to report (OQ18, to be confirmed by the accountant).
 */
import { extractVatMinor } from '../money';
import { csvOf, type CsvAmount } from './csv';
import { gulfDate } from './order-tabs';
import type { PaymentRow } from './payments';

const HEADER = ['Date', 'Booking', 'Guest', 'Method', 'Type', 'Amount AED', 'VAT AED', 'Status'];
const NOT_TAKEN: readonly PaymentRow['status'][] = [
  'due',
  'failed',
  'cancelled',
  'requires_action',
];

function amountCells({ type, status, amountMinor }: PaymentRow): (CsvAmount | string)[] {
  const sign = type === 'refund' ? -1 : 1;
  const isTaken = type === 'refund' || !NOT_TAKEN.includes(status);
  const vat = isTaken ? { amountMinor: sign * extractVatMinor(amountMinor) } : '';
  return [{ amountMinor: sign * amountMinor }, vat];
}

export function paymentsCsv(rows: readonly PaymentRow[]): string {
  const lines = rows.map((row) => [
    gulfDate(new Date(row.createdAt)),
    row.reference,
    row.guestName,
    row.provider,
    row.type,
    ...amountCells(row),
    row.status,
  ]);
  return csvOf(HEADER, lines);
}
