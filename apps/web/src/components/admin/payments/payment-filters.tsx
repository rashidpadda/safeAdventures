import { PAYMENT_STATUSES, PAYMENT_TYPES } from '@safeadventures/shared';
import { Field, Select, TextInput } from '@/components/ui/field';
import { paymentStrings as words } from './strings';

export interface Filters {
  type: string;
  status: string;
  from: string;
  to: string;
}

export const NO_FILTERS: Filters = { type: '', status: '', from: '', to: '' };

/** The query the filters stand for; `null` when the dates run backwards. */
export function queryOf({ type, status, from, to }: Filters) {
  if (from && to && from > to) return null;
  return {
    type: PAYMENT_TYPES.find((entry) => entry === type),
    status: PAYMENT_STATUSES.find((entry) => entry === status),
    from: from || undefined,
    to: to || undefined,
  };
}

export function PaymentFilters({
  filters,
  onChange,
}: {
  filters: Filters;
  onChange: (patch: Partial<Filters>) => void;
}) {
  const choices = {
    type: PAYMENT_TYPES.map((value) => [value, words.types[value]] as const),
    status: PAYMENT_STATUSES.map((value) => [value, words.statuses[value]] as const),
  };
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {(['type', 'status'] as const).map((key) => (
        <Field key={key} id={`payments-${key}`} label={words.filters[key]}>
          {(field) => (
            <Select
              {...field}
              value={filters[key]}
              onChange={(event) => onChange({ [key]: event.target.value })}
            >
              <option value="">{words.filters.all}</option>
              {choices[key].map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      ))}
      {(['from', 'to'] as const).map((key) => (
        <Field
          key={key}
          id={`payments-${key}`}
          label={words.filters[key]}
          error={key === 'to' && !queryOf(filters) ? words.badRange : undefined}
        >
          {(field) => (
            <TextInput
              {...field}
              type="date"
              value={filters[key]}
              onChange={(event) => onChange({ [key]: event.target.value })}
            />
          )}
        </Field>
      ))}
    </div>
  );
}
