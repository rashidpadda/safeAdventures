import type { FieldControlProps } from '@/components/ui/field';
import { TextInput } from '@/components/ui/field';
import type { PackageForm, PaxType } from '../draft/package-form';
import { aedToMinor } from '../draft/money-text';
import { packageStrings as words } from '../draft/package-strings';

/** The note under a price box: the saved amount once it differs, else what 0 means. */
export function priceNote(paxType: PaxType, form: PackageForm, saved?: PackageForm) {
  const before = saved?.prices[paxType];
  // Compared as amounts: "129" is not a change from "129.00".
  if (before !== undefined && aedToMinor(before) !== aedToMinor(form.prices[paxType] ?? '')) {
    return words.was(before);
  }
  return paxType === 'child' || paxType === 'infant' ? words.free : undefined;
}

/** One price in dirhams, typed as text so no decimals are lost. */
export function PriceInput({
  paxType,
  form,
  onChange,
  ...control
}: Partial<FieldControlProps> & {
  paxType: PaxType;
  form: PackageForm;
  onChange: (patch: Partial<PackageForm>) => void;
  'aria-label'?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <TextInput
      {...control}
      inputMode="decimal"
      value={form.prices[paxType] ?? ''}
      onChange={(event) => onChange({ prices: { ...form.prices, [paxType]: event.target.value } })}
    />
  );
}
