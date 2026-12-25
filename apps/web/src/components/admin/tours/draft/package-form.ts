/** A package as the boxes on screen hold it, and what saving it would send. Pure. */
import {
  createVariantRequestSchema,
  hasEveryPrice,
  PRICE_PAX_TYPES,
  updateVariantRequestSchema,
  type UpdateVariantRequest,
  type Variant,
} from '@safeadventures/shared';
import { minorToAed } from './money-text.ts';
import { priceBoxesOf, pricesOf } from './package-prices.ts';
import { packageStrings } from './package-strings.ts';

export type PaxType = (typeof PRICE_PAX_TYPES)[number];

export interface PackageForm {
  name: string;
  nameAr: string;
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
    nameAr: variant.name.ar,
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

export { previewFromPrice, priceBoxesOf } from './package-prices.ts';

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
  // One field with two boxes: the untouched one comes from the package as last read.
  if (has('name') || has('nameAr')) request.name = { en: form.name, ar: form.nameAr };
  for (const field of ['kind', 'allowChild', 'allowInfant', 'isActive'] as const) {
    if (has(field)) request[field] = form[field];
  }
  for (const field of NUMBERS) {
    if (has(field)) request[field] = numberOf(form[field]);
  }
  if (has('slots')) request.slots = timesOf(form.slots);
  // Only the boxes on screen are read; a hidden or disabled one never is. Prices merge by guest
  // type, so just the changed ones go.
  const boxes = priceBoxesOf(variant, form);
  const prices = pricesOf(form, boxes);
  const before = pricesOf(saved, boxes) ?? [];
  const changed = (prices ?? []).filter((price) => !before.some((old) => isSame(old, price)));
  if (mayPrice && changed.length > 0) request.prices = changed;
  // A merge cannot take a price away, so an emptied box would silently keep the old one.
  const isRemoving = prices !== null && before.some((old) => !form.prices[old.paxType]?.trim());
  return { request, prices, isBadPrice: mayPrice && (prices === null || isRemoving) };
}

/** The request for what changed, with a message for each refused box; null when nothing did. */
export function packageChangeOf(variant: Variant, form: PackageForm, mayPrice = true) {
  const { request, prices, isBadPrice } = changedBoxes(variant, form, mayPrice);
  if (Object.keys(request).length === 0 && !isBadPrice) return null;

  // Judged apart from the version, which every request carries.
  const hasChange = Object.keys(request).length > 0;
  request.updatedAt = variant.updatedAt;
  const result = updateVariantRequestSchema.safeParse(request);
  const errors = errorsFrom(result.success || !hasChange ? [] : result.error.issues);
  // The limits are only right beside each other, and one of them may not be in the request.
  const limitsChanged = 'minPax' in request || 'maxPax' in request;
  if (limitsChanged && numberOf(form.maxPax) < numberOf(form.minPax)) {
    errors.maxPax = packageStrings.errors.maxPax;
  }
  // Judged as the package would be afterwards, and only while it is on sale.
  const { kind, allowChild, allowInfant, isActive } = form;
  const isUnpriced =
    isActive && !hasEveryPrice({ kind, allowChild, allowInfant, prices: prices ?? [] });
  if (isBadPrice || isUnpriced) errors.prices = packageStrings.errors.prices;
  return { request: (result.success ? result.data : request) as UpdateVariantRequest, errors };
}

export function emptyPackageForm(): PackageForm {
  return {
    name: '',
    nameAr: '',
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
    name: { en: form.name, ar: form.nameAr },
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
