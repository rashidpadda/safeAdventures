/**
 * The CSV every export answers with, sample data and API alike. Every cell is quoted, and one that
 * a spreadsheet would run as a formula starts with an apostrophe.
 */
export interface CsvAmount {
  /** In fils; may be negative. Written as a number so a spreadsheet can add it up. */
  amountMinor: number;
}

function cell(value: string | CsvAmount): string {
  if (typeof value !== 'string') return `"${(value.amountMinor / 100).toFixed(2)}"`;
  // A phone number starts with "+" but holds nothing a spreadsheet could run.
  const isPhone = /^\+[\d ]+$/.test(value);
  // Formula signs count behind any leading space or line break; a leading tab or break on its own.
  const isFormula = /^\s*[=+\-@]|^[\t\r\n]/.test(value);
  const safe = !isPhone && isFormula ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function csvOf(
  header: readonly string[],
  rows: readonly (readonly (string | CsvAmount)[])[],
): string {
  const lines = [header, ...rows].map((line) => line.map(cell).join(','));
  // The byte order mark makes Excel read Arabic names correctly.
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
