import type { PaymentRow } from '@safeadventures/shared';
import { Field, TextArea, TextInput } from '@/components/ui/field';
import { money } from './money';
import { paymentStrings as words } from './strings';
import type { RefundState } from './use-refund';

export function RefundFields({ row, state }: { row: PaymentRow; state: RefundState }) {
  const { boxes, errors, change } = state;
  return (
    <div className="space-y-4">
      <Field
        id="refund-amount"
        label={words.amount}
        hint={words.upTo(money(row.refundableMinor))}
        error={errors.amount ? words.errors.amount : undefined}
      >
        {(field) => (
          <TextInput
            {...field}
            inputMode="decimal"
            value={boxes.amount}
            onChange={(event) => change({ amount: event.target.value })}
          />
        )}
      </Field>
      <Field
        id="refund-reason"
        label={words.reason}
        error={errors.reason ? words.errors.reason : undefined}
      >
        {(field) => (
          <TextArea
            {...field}
            maxLength={500}
            value={boxes.reason}
            onChange={(event) => change({ reason: event.target.value })}
          />
        )}
      </Field>
    </div>
  );
}
