/** A package as the boxes on screen hold it, and what saving it would send. Pure. */
import {
  createVariantRequestSchema,
  hasEveryPrice,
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

/** What the person typed over the saved package: only the boxes they changed. */
export type PackageEdit = Partial<PackageForm>;

export function mergedForm(variant: Variant, edit: PackageEdit = {}): PackageForm {
  const saved = formOf(variant);
  return { ...saved, ...edit, prices: { ...saved.prices, ...edit.prices } };
}

/** Adds a change to the edit; a box typed back to the saved value is forgotten. */
export function withEdit(variant: Variant, edit: PackageEdit, patch: PackageEdit): PackageEdit {
  const saved = formOf(variant);
  const next: PackageEdit = { ...edit, ...patch };
  for (const field of Object.keys(next) as PackageField[]) {
    if (field !== 'prices' && next[field] === saved[field]) delete next[field];
  }
  const typed = Object.entries({ ...edit.prices, ...patch.prices }).filter(
    ([type, text]) => text !== (saved.prices[type as PaxType] ?? ''),
  );
  if (typed.length === 0) delete next.prices;
  else next.prices = Object.fromEntries(typed);
  return next;
}

/** The guest types with a price box: per vehicle only one, per person those the package takes. */
export function priceBoxesOf(variant: Pick<Variant, 'prices'>, form: PackageForm): PaxType[] {
  const stored = variant.prices.map((price) => price.paxType);
  if (form.kind !== 'shared' && (stored.includes('vehicle') || !stored.includes('adult'))) {
    return ['vehicle'];
  }
  return [
    'adult',
    ...(form.allowChild ? (['child'] as const) : []),
    ...(form.allowInfant ? (['infant'] as const) : []),
  ];
}

/** The shown boxes' prices in fils; an empty box sets none. Null when one cannot be read. */
function pricesOf(form: PackageForm, boxes: readonly PaxType[]) {
  const typed = boxes.flatMap((paxType) => {
    const text = form.prices[paxType]?.trim() ?? '';
    return text ? [{ paxType, amountMinor: aedToMinor(text) }] : [];
  });
  return typed.every((price) => price.amountMinor !== null) ? (typed as Variant['prices']) : null;
}

const isSame = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);
const numberOf = (text: string) => (text.trim() === '' ? Number.NaN : Number(text));
const timesOf = (text: string) =>
  text
    .split(',')
    .map((time) => time.trim())
    .filter(Boolean);

function errorsFrom(issues: readonly { path: (string | number)[] }[]): PackageErrors {
  return Object.fromEntries(
    issues.map(({ path }) => {
      const field = path[0] as PackageField;
      return [field, packageStrings.errors[field]];
    }),
  );
}

/** The changed boxes as a request body, before the contract has judged it. */
function changedBoxes(variant: Variant, form: PackageForm, mayPrice: boolean) {
  const saved = formOf(variant);
  const has = (field: PackageField) => !isSame(form[field], saved[field]);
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
  // Only the boxes on screen are compared and sent; a hidden or disabled one never is.
  const boxes = priceBoxesOf(variant, form);
  const prices = pricesOf(form, boxes);
  if (mayPrice && (prices === null || !isSame(prices, pricesOf(saved, boxes)))) {
    request.prices = prices ?? [];
  }
  return { request, prices };
}

/** The request for what changed, with a message for each refused box; null when nothing did. */
export function packageChangeOf(variant: Variant, form: PackageForm, mayPrice = true) {
  const { request, prices } = changedBoxes(variant, form, mayPrice);
  if (Object.keys(request).length === 0) return null;

  const result = updateVariantRequestSchema.safeParse(request);
  const errors = errorsFrom(result.success ? [] : result.error.issues);
  // Judged as the package would be afterwards: the request may not name everything.
  const { kind, allowChild, allowInfant } = form;
  if (!hasEveryPrice({ kind, allowChild, allowInfant, prices: prices ?? [] })) {
    errors.prices = packageStrings.errors.prices;
  }
  return { request: (result.success ? result.data : request) as UpdateVariantRequest, errors };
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
    prices: pricesOf(form, priceBoxesOf({ prices: [] }, form)) ?? [],
  });
  const errors = errorsFrom(result.success ? [] : result.error.issues);
  return { request: result.success ? result.data : null, errors };
}

/** The "from" price the website would show; null while a package has no adult or vehicle price. */
export function previewFromPrice(packages: readonly { variant: Variant; form: PackageForm }[]) {
  const bases = packages.map(({ variant, form }) => {
    const prices = pricesOf(form, priceBoxesOf(variant, form)) ?? [];
    return variantBasePrice({ priceRules: prices.map((price) => ({ ...price, priority: 0 })) });
  });
  return bases.length && bases.every((base) => base > 0) ? Math.min(...bases) : null;
}
