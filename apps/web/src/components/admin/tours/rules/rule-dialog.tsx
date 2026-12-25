'use client';

import { ActionError } from '@/components/admin/ui/action-error';
import type { PriceRuleRecord, Product } from '@safeadventures/shared';
import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/admin/ui/dialog';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { useRefusedFocus } from '@/components/admin/ui/use-refused-focus';
import { Button } from '@/components/ui/button';
import { toursClient } from '../tours-client';
import { RuleFields } from './rule-fields';
import {
  emptyRuleForm,
  newRuleOf,
  ruleChangeOf,
  ruleFormOf,
  type RuleErrors,
  type RuleForm,
} from './rule-form';
import { ruleStrings as words } from './strings';

/** Sends a new rule, or what changed on a stored one. Null when nothing is to be sent. */
function requestOf(rule: PriceRuleRecord | undefined, form: RuleForm) {
  if (!rule) {
    const { request, errors } = newRuleOf(form);
    const send = request
      ? async () => (await toursClient()).createPriceRule(form.variantId, request)
      : null;
    return { errors, send };
  }
  const change = ruleChangeOf(rule, form);
  if (!change) return { errors: {}, send: null };
  const isValid = Object.keys(change.errors).length === 0;
  const send = isValid
    ? async () => (await toursClient()).updatePriceRule(rule.variantId, rule.id, change.request)
    : null;
  return { errors: change.errors, send };
}

/** Mounted while open. It saves by itself and leaves the page's draft alone. */
export function RuleDialog({
  variants,
  rule,
  onClose,
  onSaved,
}: {
  variants: Product['variants'];
  /** Absent for a new rule. */
  rule?: PriceRuleRecord;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [start] = useState(() =>
    rule ? ruleFormOf(rule) : emptyRuleForm(variants[0] ?? { id: '', prices: [] }),
  );
  const [form, setForm] = useState(start);
  const [errors, setErrors] = useState<RuleErrors>({});
  const { isBusy, error, run } = useClientAction();
  const [isStale, setStale] = useState(false);
  const { container, refuse } = useRefusedFocus<HTMLFormElement>();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const { errors: found, send } = requestOf(rule, form);
    setErrors(found);
    if (!send) return Object.keys(found).length > 0 ? refuse() : onClose();
    const result = await run<unknown, string>(send);
    if (result?.ok) onSaved();
    // The rule on screen is out of date: saving it again would only be refused again.
    else setStale(result?.error === 'refused' && result.reason === 'version_conflict');
  }

  function dismiss() {
    const isTyped = JSON.stringify(form) !== JSON.stringify(start);
    if (!isTyped || window.confirm(words.discard)) onClose();
  }

  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && dismiss()}
      title={rule ? words.editTitle : words.addTitle}
      description={words.body}
      isLocked={isBusy}
      footer={
        <>
          <Button variant="outline" disabled={isBusy} onClick={onClose}>
            {words.cancel}
          </Button>
          <Button type="submit" form="price-rule" variant="dark" disabled={isBusy}>
            {words.save}
          </Button>
        </>
      }
    >
      <form
        ref={container}
        id="price-rule"
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
      >
        <RuleFields
          variants={variants}
          form={form}
          errors={errors}
          isStored={Boolean(rule)}
          onChange={(patch) => {
            setForm((current) => ({ ...current, ...patch }));
            setErrors({});
          }}
        />
      </form>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          <ActionError error={error} message={isStale ? words.stale : undefined} />
        </p>
      ) : null}
    </Dialog>
  );
}
