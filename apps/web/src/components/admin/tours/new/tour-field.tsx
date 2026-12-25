import type { InputHTMLAttributes, ReactNode } from 'react';
import { Field, Select, TextInput } from '@/components/ui/field';
import type { NewTourBox, NewTourForm } from './new-tour-form';
import { newTourStrings as words } from './strings';

export interface NewTourFieldsProps {
  form: NewTourForm;
  errors: Partial<Record<NewTourBox, string>>;
  onChange: (patch: Partial<NewTourForm>) => void;
}

type FormKey = keyof NewTourForm;
/** The box an error belongs to carries its own name for the two cancellation figures. */
const BOX_OF: Partial<Record<FormKey, NewTourBox>> = {
  cancellationHours: 'hours',
  cancellationPercent: 'percent',
};

function wiringOf(name: FormKey, errors: NewTourFieldsProps['errors']) {
  const box = BOX_OF[name] ?? (name as NewTourBox);
  const label = (BOX_OF[name] ?? name) as keyof typeof words.labels;
  return { id: `new-tour-${name}`, label: words.labels[label], error: errors[box] };
}

export function TourTextField({
  name,
  form,
  errors,
  onChange,
  hint,
  className,
  ...input
}: NewTourFieldsProps & { name: FormKey; hint?: string } & Omit<
    InputHTMLAttributes<HTMLInputElement>,
    'name' | 'form' | 'onChange'
  >) {
  return (
    <Field {...wiringOf(name, errors)} hint={hint} className={className}>
      {(field) => (
        <TextInput
          {...field}
          {...input}
          value={form[name]}
          onChange={(event) => onChange({ [name]: event.target.value })}
        />
      )}
    </Field>
  );
}

export function TourSelectField({
  name,
  form,
  errors,
  onChange,
  children,
}: NewTourFieldsProps & { name: FormKey; children: ReactNode }) {
  return (
    <Field {...wiringOf(name, errors)}>
      {(field) => (
        <Select
          {...field}
          value={form[name]}
          onChange={(event) => onChange({ [name]: event.target.value })}
        >
          {children}
        </Select>
      )}
    </Field>
  );
}
