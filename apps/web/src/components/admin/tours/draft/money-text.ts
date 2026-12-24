/** Dirhams as typed, and fils as stored. Worked on as text, so no amount is ever a float. */
const AMOUNT = /^(\d{1,7})(?:\.(\d{1,2}))?$/;

export function aedToMinor(typed: string): number | null {
  const match = AMOUNT.exec(typed.trim());
  if (!match) return null;
  const [, dirhams = '', fils = ''] = match;
  return Number(dirhams) * 100 + Number(fils.padEnd(2, '0'));
}

export function minorToAed(minor: number): string {
  const digits = String(minor).padStart(3, '0');
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`;
}
