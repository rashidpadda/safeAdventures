/** A package as the boxes on screen hold it, and what saving it would send. Pure. */
import {
  createVariantRequestSchema,
  PRICE_PAX_TYPES,
  updateVariantRequestSchema,
  variantBasePrice,
  type UpdateVariantRequest,
  type Variant,
} from '@safeadventures/shared';
import { aedToMinor, minorToAed } from './money-text.ts';
import { packageStrings } from './package-strings.ts';

export type PaxType = (typeof PRICE_PAX_TYPES)[number];

export interface PackageForm {
  name: string;
  kind: Variant['kind'];
  minPax: string;
  maxPax: string;
  allowChild: boolean;
  allowInfant: boolean;
  slots: string;
  capacity: string;
  cutoffMinutes: string;
  isActive: boolean;
  prices: Partial<Record<PaxType, string>>;
}

export type PackageField = keyof PackageForm;
export type PackageErrors = Partial<Record<PackageField, string>>;

const NUMBERS = ['minPax', 'maxPax', 'capacity', 'cutoffMinutes'] as const;

export function formOf(variant: Variant): PackageForm {
  return {
    name: variant.name.en,
    kind: variant.kind,
    minPax: String(variant.minPax),
    maxPax: String(variant.maxPax),
    allowChild: variant.allowChild,
    allowInfant: variant.allowInfant,
    slots: variant.slots.join(', '),
    capacity: String(variant.capacity),
    cutoffMinutes: String(variant.cutoffMinutes),
    isActive: variant.isActive,
    prices: Object.fromEntries(
      variant.prices.map((price) => [price.paxType, minorToAed(price.amountMinor)]),
    ),
  };
}

/** The guest types to offer a price box for. */
export function priceBoxesOf(variant: Pick<Variant, 'prices'>, form: PackageForm): PaxType[] {
  const stored = variant.prices.map((price) => price.paxType);
  if (form.kind !== 'shared' && (stored.includes('vehicle') || stored.length === 0)) {
    return ['vehicle'];
  }
  const allowed: PaxType[] = [
    'adult',
    ...(form.allowChild ? (['child'] as const) : []),
    ...(form.allowInfant ? (['infant'] as const) : []),
  ];
  return PRICE_PAX_TYPES.filter((type) => allowed.includes(type) || stored.includes(type));
}

/** Typed prices in fils; a box left empty sets no price. Null when one cannot be read. */
function pricesOf(form: PackageForm) {
  const typed = PRICE_PAX_TYPES.flatMap((paxType) => {
    const text = form.prices[paxType]?.trim() ?? '';
    return text ? [{ paxType, amountMinor: aedToMinor(text) }] : [];
  });
  return typed.every((price) => price.amountMinor !== null) ? typed : null;
}

const isSame = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);
const numberOf = (text: string) => (text.trim() === '' ? Number.NaN : Number(text));
const timesOf = (text: string) =>
  text
    .split(',')
    .map((time) => time.trim())
    .filter(Boolean);

/** The request for the changed boxes, with a message for each box that is refused; null when none changed. */
export function packageChangeOf(variant: Variant, form: PackageForm) {
  const saved = formOf(variant);
  const has = (field: PackageField) => !isSame(form[field], saved[field]);
  const prices = pricesOf(form);
  const hasPrices = prices === null || !isSame(prices, pricesOf(saved));
  const request: Record<string, unknown> = {};

  if (has('name')) request.name = { en: form.name, ar: variant.name.ar };
  for (const field of ['kind', 'allowChild', 'allowInfant', 'isActive'] as const) {
    if (has(field)) request[field] = form[field];
  }
  // Both limits travel together: each is only right beside the other.
  const limitsChanged = has('minPax') || has('maxPax');
  for (const field of NUMBERS) {
    const isLimit = field === 'minPax' || field === 'maxPax';
    if (has(field) || (isLimit && limitsChanged)) request[field] = numberOf(form[field]);
  }
  if (has('slots')) request.slots = timesOf(form.slots);
  if (hasPrices) request.prices = prices ?? [];

  if (Object.keys(request).length === 0) return null;

  const errors: PackageErrors = {};
  const result = updateVariantRequestSchema.safeParse(request);
  for (const issue of result.success ? [] : result.error.issues) {
    const field = issue.path[0] as PackageField;
    errors[field] = packageStrings.errors[field];
  }
  return { request: (result.success ? result.data : request) as UpdateVariantRequest, errors };
}

/** The "from" price the website would show with these boxes, by the storefront's own rule. */
export function previewFromPrice(packages: readonly { variant: Variant; form: PackageForm }[]) {
  const bases = packages.map(({ variant, form }) =>
    variantBasePrice({
      priceRules: (pricesOf(form) ?? variant.prices).map((price) => ({
        paxType: price.paxType,
        amountMinor: price.amountMinor ?? 0,
        priority: 0,
      })),
    }),
  );
  return bases.length ? Math.min(...bases) : 0;
}

export function emptyPackageForm(): PackageForm {
  return {
    name: '',
    kind: 'shared',
    minPax: '1',
    maxPax: '6',
    allowChild: true,
    allowInfant: true,
    slots: '',
    capacity: '',
    cutoffMinutes: '180',
    isActive: true,
    prices: {},
  };
}

/** What adding this package would send, with a message for each box the contract refuses. */
export function newPackageOf(form: PackageForm) {
  const result = createVariantRequestSchema.safeParse({
    name: { en: form.name, ar: '' },
    kind: form.kind,
    minPax: numberOf(form.minPax),
    maxPax: numberOf(form.maxPax),
    allowChild: form.allowChild,
    allowInfant: form.allowInfant,
    slots: timesOf(form.slots),
    capacity: numberOf(form.capacity),
    cutoffMinutes: numberOf(form.cutoffMinutes),
    prices: pricesOf(form) ?? [],
  });
  const errors: PackageErrors = {};
  for (const issue of result.success ? [] : result.error.issues) {
    const field = issue.path[0] as PackageField;
    errors[field] = packageStrings.errors[field];
  }
  return { request: result.success ? result.data : null, errors };
}
