/** A price rule as its boxes hold it, and what saving it would send. Pure. */
import {
  createPriceRuleRequestSchema,
  updatePriceRuleRequestSchema,
  type CreatePriceRuleRequest,
  type PriceRuleRecord,
  type UpdatePriceRuleRequest,
  type Variant,
} from '@safeadventures/shared';
import { aedToMinor, minorToAed } from '../draft/money-text.ts';
import { ruleStrings } from './strings.ts';

export interface RuleForm {
  variantId: string;
  paxType: PriceRuleRecord['paxType'];
  mode: 'amount' | 'percent';
  value: string;
  validFrom: string;
  validTo: string;
  days: number[];
  leadDays: string;
  priority: string;
}

export type RuleErrors = Partial<Record<keyof typeof ruleStrings.errors, string>>;

export function emptyRuleForm(variant: Pick<Variant, 'id' | 'prices'>): RuleForm {
  return {
    variantId: variant.id,
    paxType: variant.prices[0]?.paxType ?? 'adult',
    mode: 'amount',
    value: '',
    validFrom: '',
    validTo: '',
    days: [],
    leadDays: '',
    priority: '10',
  };
}

export function ruleFormOf(rule: PriceRuleRecord): RuleForm {
  const isPercent = rule.percent !== undefined;
  return {
    variantId: rule.variantId,
    paxType: rule.paxType,
    mode: isPercent ? 'percent' : 'amount',
    value: isPercent ? String(rule.percent) : minorToAed(rule.amountMinor ?? 0),
    validFrom: rule.validFrom ?? '',
    validTo: rule.validTo ?? '',
    days: rule.daysOfWeek ?? [],
    leadDays: rule.leadDays === undefined ? '' : String(rule.leadDays),
    priority: String(rule.priority),
  };
}

/** A plain whole number: `Number` alone would also take "0x10" and "1e1". */
const numberOf = (text: string) => (/^[+-]?\d+$/.test(text.trim()) ? Number(text) : Number.NaN);

/** The stored values the boxes stand for; `null` marks an empty condition. */
function valuesOf(form: RuleForm) {
  const typed = form.value.trim() === '' ? Number.NaN : null;
  const amount = aedToMinor(form.value) ?? Number.NaN;
  return {
    paxType: form.paxType,
    amountMinor: form.mode === 'amount' ? (typed ?? amount) : null,
    percent: form.mode === 'percent' ? numberOf(form.value) : null,
    validFrom: form.validFrom || null,
    validTo: form.validTo || null,
    daysOfWeek: form.days.length ? [...form.days].sort((a, b) => a - b) : null,
    leadDays: form.leadDays.trim() === '' ? null : numberOf(form.leadDays),
    priority: numberOf(form.priority),
  };
}

const BOX_OF: Record<string, keyof RuleErrors> = { amountMinor: 'value', percent: 'value' };

function errorsFrom(issues: readonly { path: (string | number)[] }[]): RuleErrors {
  return Object.fromEntries(
    issues.map(({ path }) => {
      const key = String(path[0] ?? 'value');
      const box = BOX_OF[key] ?? (key as keyof RuleErrors);
      return [box, ruleStrings.errors[box]];
    }),
  );
}

export function newRuleOf(form: RuleForm) {
  const set = Object.fromEntries(
    Object.entries(valuesOf(form)).filter(([, value]) => value !== null),
  );
  const result = createPriceRuleRequestSchema.safeParse({ ...set, isActive: true });
  return {
    request: result.success ? (result.data as CreatePriceRuleRequest) : null,
    errors: errorsFrom(result.success ? [] : result.error.issues),
  };
}

/** What changed from the stored rule; null when nothing did. */
export function ruleChangeOf(rule: PriceRuleRecord, form: RuleForm) {
  const before = valuesOf(ruleFormOf(rule));
  const after = valuesOf(form);
  const changed = Object.fromEntries(
    Object.entries(after).filter(
      ([key, value]) =>
        JSON.stringify(value) !== JSON.stringify(before[key as keyof typeof before]),
    ),
  );
  if (Object.keys(changed).length === 0) return null;
  const versioned = { ...changed, updatedAt: rule.updatedAt };
  const result = updatePriceRuleRequestSchema.safeParse(versioned);
  // The dates are judged together, though only one may be in the request.
  const whole = newRuleOf(form);
  const errors = {
    ...errorsFrom(result.success ? [] : result.error.issues),
    ...whole.errors,
  };
  return { request: versioned as UpdatePriceRuleRequest, errors };
}
