import { extractVatMinor } from './money';

export type PaxType = 'adult' | 'child' | 'infant';
export type PricePaxType = PaxType | 'vehicle';

export interface PriceRule {
  paxType: PricePaxType;
  /** A price, unless the rule is a `percent` change to the base price. */
  amountMinor?: number;
  percent?: number;
  validFrom?: string;
  validTo?: string;
  daysOfWeek?: number[];
  /** Applies when booked at least this many days ahead. */
  leadDays?: number;
  /** Switched off when false; rules stored before this are on. */
  isActive?: boolean;
  priority: number;
}

/** A rule with what it comes to. */
export type PricedRule = PriceRule & { amountMinor: number };

export interface AddonDef {
  id: string;
  priceMinor: number;
  perPax: boolean;
  maxQty: number;
}

export interface PromoDef {
  type: 'percent' | 'fixed';
  value: number;
  minSpendMinor?: number;
}

export interface QuoteRequest {
  date: string;
  pax: { adult: number; child: number; infant: number };
  addons: { id: string; qty: number }[];
  kind: 'shared' | 'private' | 'vip';
  minPax: number;
  maxPax: number;
  allowChild: boolean;
  allowInfant: boolean;
  rules: PriceRule[];
  addonsCatalog: AddonDef[];
  promo?: PromoDef | null;
  /** The Gulf day of booking. Without it, no early-booking rule applies. */
  bookedOn?: string;
}

export interface QuoteLine {
  code: string;
  qty: number;
  unitMinor: number;
  totalMinor: number;
}

export type QuoteError =
  | 'DATE_INVALID'
  | 'MIN_PAX'
  | 'MAX_PAX'
  | 'NO_ADULT'
  | 'NO_PRICE'
  | 'CHILD_NOT_ALLOWED'
  | 'INFANT_NOT_ALLOWED'
  | 'ADDON_UNKNOWN'
  | 'ADDON_QTY';

export interface QuoteResult {
  ok: boolean;
  errors: QuoteError[];
  lines: QuoteLine[];
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: 'AED';
}

export function weekdayInDubai(isoDate: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const parsed = new Date(`${isoDate}T12:00:00+04:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  const [year, month, day] = isoDate.split('-').map((part) => Number(part));
  if (!year || !month || !day) return null;
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }
  return parsed.getUTCDay();
}

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** When the trip is, and when it is being booked. */
export interface PricingDay {
  date: string;
  weekday: number;
  bookedOn?: string;
}

function ruleMatches(rule: PriceRule, { date, weekday, bookedOn }: PricingDay): boolean {
  if (rule.isActive === false) return false;
  if (rule.validFrom && date < rule.validFrom) return false;
  if (rule.validTo && date > rule.validTo) return false;
  if (rule.daysOfWeek && rule.daysOfWeek.length > 0 && !rule.daysOfWeek.includes(weekday))
    return false;
  if (rule.leadDays && !(bookedOn && daysBetween(bookedOn, date) >= rule.leadDays)) return false;
  return true;
}

/** What a rule comes to; null for a percentage with no base price to work from. */
function priced(rule: PriceRule, base: PriceRule | undefined): PricedRule | null {
  if (rule.amountMinor !== undefined) return { ...rule, amountMinor: rule.amountMinor };
  if (rule.percent === undefined || base?.amountMinor === undefined) return null;
  return { ...rule, amountMinor: Math.round((base.amountMinor * (100 + rule.percent)) / 100) };
}

export function pickPrice(
  rules: PriceRule[],
  paxType: PricePaxType,
  day: PricingDay,
): PricedRule | undefined {
  const own = rules.filter((rule) => rule.paxType === paxType);
  const base = own.find((rule) => rule.priority === 0);
  // Without a base the package does not sell by this type: a rule left behind must not price it.
  if (!base) return undefined;
  const matched = own.filter((rule) => ruleMatches(rule, day));
  matched.sort(
    (a, b) => b.priority - a.priority || (b.validFrom ?? '').localeCompare(a.validFrom ?? ''),
  );
  for (const rule of matched) {
    const price = priced(rule, base);
    if (price) return price;
  }
  return undefined;
}

function seats(pax: QuoteRequest['pax']): number {
  return pax.adult + pax.child;
}

export function discountFor(subtotalMinor: number, promo: PromoDef | null | undefined): number {
  if (!promo || subtotalMinor <= 0) return 0;
  if (promo.minSpendMinor && subtotalMinor < promo.minSpendMinor) return 0;
  if (promo.type === 'percent')
    return Math.min(subtotalMinor, Math.round((subtotalMinor * promo.value) / 100));
  return Math.min(subtotalMinor, Math.max(0, promo.value));
}

export function quotePrice(input: QuoteRequest): QuoteResult {
  const errors: QuoteError[] = [];
  const lines: QuoteLine[] = [];
  const weekday = weekdayInDubai(input.date);
  if (weekday === null) errors.push('DATE_INVALID');
  if (input.pax.adult < 1) errors.push('NO_ADULT');
  if (!input.allowChild && input.pax.child > 0) errors.push('CHILD_NOT_ALLOWED');
  if (!input.allowInfant && input.pax.infant > 0) errors.push('INFANT_NOT_ALLOWED');
  const seatCount = seats(input.pax);
  if (seatCount < input.minPax) errors.push('MIN_PAX');
  if (seatCount > input.maxPax) errors.push('MAX_PAX');

  if (weekday !== null && errors.length === 0) {
    const day = { date: input.date, weekday, bookedOn: input.bookedOn };
    const vehicle = input.kind !== 'shared' ? pickPrice(input.rules, 'vehicle', day) : undefined;
    if (vehicle) {
      lines.push({
        code: 'vehicle',
        qty: 1,
        unitMinor: vehicle.amountMinor,
        totalMinor: vehicle.amountMinor,
      });
    } else {
      const types: PaxType[] = ['adult', 'child', 'infant'];
      for (const paxType of types) {
        const qty = input.pax[paxType];
        if (qty <= 0) continue;
        const rule = pickPrice(input.rules, paxType, day);
        if (!rule) {
          errors.push('NO_PRICE');
          break;
        }
        lines.push({
          code: paxType,
          qty,
          unitMinor: rule.amountMinor,
          totalMinor: rule.amountMinor * qty,
        });
      }
    }
  }

  for (const selected of input.addons) {
    const addon = input.addonsCatalog.find((item) => item.id === selected.id);
    if (!addon) {
      errors.push('ADDON_UNKNOWN');
      continue;
    }
    if (selected.qty < 1 || selected.qty > addon.maxQty) {
      errors.push('ADDON_QTY');
      continue;
    }
    const qty = addon.perPax ? selected.qty * Math.max(seatCount, 0) : selected.qty;
    lines.push({
      code: `addon:${addon.id}`,
      qty,
      unitMinor: addon.priceMinor,
      totalMinor: addon.priceMinor * qty,
    });
  }

  const subtotalMinor = lines.reduce((sum, line) => sum + line.totalMinor, 0);
  const ok = errors.length === 0;
  const discountMinor = ok ? discountFor(subtotalMinor, input.promo) : 0;
  const totalMinor = ok ? subtotalMinor - discountMinor : 0;
  const taxMinor = ok ? extractVatMinor(totalMinor) : 0;

  return {
    ok,
    errors,
    lines: ok ? lines : [],
    subtotalMinor: ok ? subtotalMinor : 0,
    discountMinor,
    taxMinor,
    totalMinor,
    currency: 'AED',
  };
}
