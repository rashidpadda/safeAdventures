'use client';

import type { Product, Promo } from '@safeadventures/shared';
import { useState, type FormEvent } from 'react';
import { ActionError } from '@/components/admin/ui/action-error';
import { Dialog } from '@/components/admin/ui/dialog';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { useRefusedFocus } from '@/components/admin/ui/use-refused-focus';
import { Button } from '@/components/ui/button';
import { PromoFields } from './promo-fields';
import {
  emptyPromoForm,
  newPromoOf,
  promoChangeOf,
  promoFormOf,
  type PromoErrors,
  type PromoForm,
} from './promo-form';
import { promosClient } from './promos-client';
import { promoStrings as words } from './strings';

/** Sends a new code, or what changed on a stored one. Null when nothing is to be sent. */
function requestOf(promo: Promo | undefined, form: PromoForm) {
  if (!promo) {
    const { request, errors } = newPromoOf(form);
    const send = request ? async () => (await promosClient()).create(request) : null;
    return { errors, send };
  }
  const change = promoChangeOf(promo, form);
  if (!change) return { errors: {}, send: null };
  const isValid = Object.keys(change.errors).length === 0;
  const send = isValid ? async () => (await promosClient()).update(promo.id, change.request) : null;
  return { errors: change.errors, send };
}

/** Mounted while open. */
export function PromoDialog({
  promo,
  tours,
  onClose,
  onSaved,
}: {
  /** Absent for a new code. */
  promo?: Promo;
  tours: Product[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [start] = useState(() => (promo ? promoFormOf(promo) : emptyPromoForm()));
  const [form, setForm] = useState(start);
  const [errors, setErrors] = useState<PromoErrors>({});
  const [refusal, setRefusal] = useState<string | null>(null);
  const { isBusy, error, run, reset } = useClientAction();
  const { container, refuse } = useRefusedFocus<HTMLFormElement>();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { errors: found, send } = requestOf(promo, form);
    setErrors(found);
    setRefusal(null);
    if (!send) return Object.keys(found).length > 0 ? refuse() : onClose();
    const result = await run(send);
    if (result?.ok) onSaved();
    else if (result?.error === 'refused' && result.reason) {
      setRefusal(words.refusals[result.reason]);
    }
  }

  function dismiss() {
    const isTyped = JSON.stringify(form) !== JSON.stringify(start);
    if (!isTyped || window.confirm(words.discard)) onClose();
  }

  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && dismiss()}
      title={promo ? words.editTitle(promo.code) : words.newTitle}
      description={words.body}
      isLocked={isBusy}
      footer={
        <>
          <Button variant="outline" disabled={isBusy} onClick={onClose}>
            {words.cancel}
          </Button>
          <Button type="submit" form="promo-editor" variant="dark" disabled={isBusy}>
            {words.save}
          </Button>
        </>
      }
    >
      <form ref={container} id="promo-editor" noValidate onSubmit={(event) => void submit(event)}>
        <PromoFields
          form={form}
          errors={errors}
          tours={tours}
          isStored={Boolean(promo)}
          onChange={(patch) => {
            setForm((current) => ({ ...current, ...patch }));
            setErrors({});
            setRefusal(null);
            reset();
          }}
        />
      </form>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          <ActionError error={error} message={refusal ?? undefined} />
        </p>
      ) : null}
    </Dialog>
  );
}
