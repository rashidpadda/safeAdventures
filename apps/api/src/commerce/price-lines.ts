import type { QuoteLine } from '@safeadventures/shared';

/** A line of what was charged, stored with the order so later price changes do not rewrite it. */
export interface PriceLine {
  label: string;
  quantity: number;
  unitMinor: number;
  totalMinor: number;
}

const LABELS: Record<string, string> = {
  adult: 'Adult',
  child: 'Child',
  infant: 'Infant',
  vehicle: 'Vehicle',
};
const ADDON_PREFIX = 'addon:';

export function priceLinesOf(
  lines: readonly QuoteLine[],
  addons: readonly { _id: unknown; name: { en: string } }[],
): PriceLine[] {
  const labelOf = (code: string) => {
    const label = code.startsWith(ADDON_PREFIX)
      ? addons.find((addon) => `${ADDON_PREFIX}${String(addon._id)}` === code)?.name.en
      : LABELS[code];
    if (label === undefined) throw new Error(`No label for the price line "${code}"`);
    return label;
  };
  return lines.map(({ code, qty, unitMinor, totalMinor }) => ({
    label: labelOf(code),
    quantity: qty,
    unitMinor,
    totalMinor,
  }));
}
