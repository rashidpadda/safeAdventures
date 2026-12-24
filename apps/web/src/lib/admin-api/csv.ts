/**
 * CSV the sample clients answer with; the API follows the same rules. Every cell is quoted, and one
 * that a spreadsheet would run as a formula starts with an apostrophe.
 */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function csvOf(header: readonly string[], rows: readonly (readonly string[])[]): string {
  const lines = [header, ...rows].map((line) => line.map(cell).join(','));
  // The byte order mark makes Excel read Arabic names correctly.
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
