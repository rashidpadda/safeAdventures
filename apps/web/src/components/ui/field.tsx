import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/cn';

/** Shared control look: 48px high, 16px text (so phones do not zoom on focus), ring instead of border. */
export const controlClass =
  'block scroll-mb-32 h-12 w-full rounded-[14px] bg-surface px-3.5 text-base font-medium text-ink shadow-[0_0_0_1.5px_var(--line-strong)] placeholder:text-ink-muted/70 focus-visible:shadow-[0_0_0_2px_var(--ink)] focus-visible:outline-none aria-[invalid=true]:shadow-[0_0_0_2px_var(--danger)]';

/** What a control needs to be wired to its label, hint and error. */
export interface FieldControlProps {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}

/**
 * Label, control, hint and error message. The control comes from a render function so it gets the
 * ids and `aria-invalid` it needs; the error is announced when it appears (role="alert").
 */
export function Field({
  id,
  label,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  className?: string;
  children: (props: FieldControlProps) => ReactNode;
}) {
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-[13px] font-semibold leading-none text-ink">
        {label}
      </label>
      {children({
        id,
        'aria-describedby': describedBy || undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 text-[13px] font-medium text-danger">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-[12.5px] leading-snug text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function TextInput({ className, ...rest }, ref) {
    return <input ref={ref} className={cn(controlClass, className)} {...rest} />;
  },
);

export const TextArea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function TextArea({ className, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(controlClass, 'h-auto min-h-24 resize-y py-3 leading-normal', className)}
      {...rest}
    />
  );
});

export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...rest }, ref) {
    return (
      <select ref={ref} className={cn(controlClass, 'cursor-pointer pe-8', className)} {...rest}>
        {children}
      </select>
    );
  },
);

/** Checkbox with a 44px tap area; the label may hold links. */
export const CheckboxField = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
    label: ReactNode;
    error?: string | null;
  }
>(function CheckboxField({ label, error, id, className, ...rest }, ref) {
  return (
    <div className={className}>
      <div className="flex items-start gap-3">
        <input
          ref={ref}
          id={id}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-terracotta"
          {...rest}
        />
        <label
          htmlFor={id}
          className="min-h-11 cursor-pointer pt-px text-[15px] leading-snug text-ink"
        >
          {label}
        </label>
      </div>
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="ms-9 mt-1 text-[13px] font-medium text-danger"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
});

/** A selectable card (payment option): terracotta ring and peach fill when selected. */
export function RadioCard({
  selected,
  title,
  description,
  aside,
  children,
}: {
  selected: boolean;
  title: string;
  description?: string;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl p-4 transition-colors sm:p-5',
        selected
          ? 'bg-peach shadow-[0_0_0_2px_var(--terracotta)]'
          : 'bg-surface shadow-[0_0_0_1.5px_var(--line-strong)]',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className={cn(
            'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full',
            selected ? 'bg-terracotta' : 'bg-surface shadow-[inset_0_0_0_1.5px_var(--line-strong)]',
          )}
        >
          {selected ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold text-ink">{title}</p>
          {description ? (
            <p className="mt-1 text-[13.5px] leading-snug text-ink-muted">{description}</p>
          ) : null}
          {children}
        </div>
        {aside}
      </div>
    </div>
  );
}
