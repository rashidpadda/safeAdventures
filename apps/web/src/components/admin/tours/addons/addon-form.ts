/** An extra as its boxes hold it, and what saving it would send. Pure. */
import {
  createAddonRequestSchema,
  updateAddonRequestSchema,
  type Addon,
  type CreateAddonRequest,
  type UpdateAddonRequest,
} from '@safeadventures/shared';
import { aedToMinor, minorToAed } from '../draft/money-text.ts';
import { addonStrings } from './strings.ts';

export interface AddonForm {
  name: string;
  nameAr: string;
  price: string;
  perPax: boolean;
  maxQty: string;
}

export type AddonErrors = Partial<Record<keyof typeof addonStrings.errors, string>>;

export const emptyAddonForm = (): AddonForm => ({
  name: '',
  nameAr: '',
  price: '',
  perPax: true,
  maxQty: '1',
});

export const addonFormOf = (addon: Addon): AddonForm => ({
  name: addon.name.en,
  nameAr: addon.name.ar,
  price: minorToAed(addon.priceMinor),
  perPax: addon.perPax,
  maxQty: String(addon.maxQty),
});

const valuesOf = (form: AddonForm) => ({
  name: { en: form.name.trim(), ar: form.nameAr.trim() },
  priceMinor: aedToMinor(form.price) ?? Number.NaN,
  perPax: form.perPax,
  maxQty: form.maxQty.trim() === '' ? Number.NaN : Number(form.maxQty),
});

const BOX_OF: Record<string, keyof AddonErrors> = {
  name: 'name',
  priceMinor: 'price',
  maxQty: 'maxQty',
};

function errorsFrom(issues: readonly { path: (string | number)[] }[]): AddonErrors {
  return Object.fromEntries(
    issues.map(({ path }) => {
      const box = BOX_OF[String(path[0])] ?? 'name';
      return [box, addonStrings.errors[box]];
    }),
  );
}

export function newAddonOf(form: AddonForm) {
  const result = createAddonRequestSchema.safeParse(valuesOf(form));
  return {
    request: result.success ? (result.data as CreateAddonRequest) : null,
    errors: errorsFrom(result.success ? [] : result.error.issues),
  };
}

/** What changed from the stored extra; null when nothing did. */
export function addonChangeOf(addon: Addon, form: AddonForm) {
  const before = valuesOf(addonFormOf(addon));
  const after = valuesOf(form);
  const changed = Object.fromEntries(
    Object.entries(after).filter(
      ([key, value]) =>
        JSON.stringify(value) !== JSON.stringify(before[key as keyof typeof before]),
    ),
  );
  if (Object.keys(changed).length === 0) return null;
  const result = updateAddonRequestSchema.safeParse(changed);
  return {
    request: changed as UpdateAddonRequest,
    errors: errorsFrom(result.success ? [] : result.error.issues),
  };
}
