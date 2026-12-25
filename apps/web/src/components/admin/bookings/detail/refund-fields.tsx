'use client';

import { formatMoney } from '@safeadventures/shared';
import { Field, TextInput } from '@/components/ui/field';
import type { CancelOptions, RefundChoice } from './cancel-choices';
import { detailStrings as words } from './strings';

/** The money choice. Nothing is preselected: the person says what happens. */
export function RefundFields({
  options,
  choice,
  amount,
  onChoice,
  onAmount,
}: {
  options: CancelOptions;
  choice: RefundChoice | null;
  amount: string;
  onChoice: (choice: RefundChoice) => void;
  onAmount: (amount: string) => void;
}) {
  const refundable = formatMoney(options.refundableMinor, 'AED', 'en');
  const label = {
    full: words.choices.full(refundable),
    part: words.choices.part,
    none: words.choices.none,
  };
  return (
    <fieldset className="space-y-1">
      <legend className="mb-1 text-[13px] font-semibold">{words.refundLegend}</legend>
      {options.choices.map((value) => (
        <label key={value} className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="radio"
            name="refund"
            className="h-5 w-5 accent-terracotta"
            checked={choice === value}
            onChange={() => onChoice(value)}
          />
          {label[value]}
        </label>
      ))}
      {choice === 'part' ? (
        <Field id="refund-amount" label={words.partAmount} hint={words.partHint(refundable)}>
          {(field) => (
            <TextInput
              {...field}
              inputMode="decimal"
              value={amount}
              onChange={(event) => onAmount(event.target.value)}
            />
          )}
        </Field>
      ) : null}
    </fieldset>
  );
}
