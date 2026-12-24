'use client';

import { ActionError } from '@/components/admin/ui/action-error';
import type { Addon } from '@safeadventures/shared';
import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/admin/ui/dialog';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { useRefusedFocus } from '@/components/admin/ui/use-refused-focus';
import { Button } from '@/components/ui/button';
import { rebased } from '../draft/rebased';
import { toursClient } from '../tours-client';
import { AddonFields } from './addon-fields';
import {
  addonChangeOf,
  addonFormOf,
  emptyAddonForm,
  newAddonOf,
  type AddonErrors,
  type AddonForm,
} from './addon-form';
import { addonStrings as words } from './strings';

/** Reads the extra again first, so only what was typed is laid over it. */
async function sendChange(tourId: string, opened: Addon, form: AddonForm) {
  const client = await toursClient();
  const read = await client.get(tourId);
  if (!read.ok) return read;
  const latest = read.data.addons.find((entry) => entry.id === opened.id) ?? opened;
  const typed = rebased(form, addonFormOf(opened), addonFormOf(latest));
  const request = addonChangeOf(latest, typed)?.request;
  return request
    ? client.updateAddon(tourId, latest.id, request)
    : { ok: true as const, data: latest };
}

/** Sends a new extra, or what changed on a stored one. Null when nothing is to be sent. */
function requestOf(tourId: string, addon: Addon | undefined, form: AddonForm) {
  if (!addon) {
    const { request, errors } = newAddonOf(form);
    const send = request ? async () => (await toursClient()).createAddon(tourId, request) : null;
    return { errors, send };
  }
  const change = addonChangeOf(addon, form);
  if (!change) return { errors: {}, send: null };
  const isValid = Object.keys(change.errors).length === 0;
  const send = isValid ? () => sendChange(tourId, addon, form) : null;
  return { errors: change.errors, send };
}

/** Mounted while open. It saves by itself and leaves the page's draft alone. */
export function AddonDialog({
  tourId,
  addon,
  onClose,
  onSaved,
}: {
  tourId: string;
  /** Absent for a new extra. */
  addon?: Addon;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [start] = useState(() => (addon ? addonFormOf(addon) : emptyAddonForm()));
  const [form, setForm] = useState(start);
  const [errors, setErrors] = useState<AddonErrors>({});
  const { isBusy, error, run } = useClientAction();
  const { container, refuse } = useRefusedFocus<HTMLFormElement>();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const { errors: found, send } = requestOf(tourId, addon, form);
    setErrors(found);
    if (!send) return Object.keys(found).length > 0 ? refuse() : onClose();
    const result = await run(send);
    if (result?.ok) onSaved();
  }

  function dismiss() {
    const isTyped = JSON.stringify(form) !== JSON.stringify(start);
    if (!isTyped || window.confirm(words.discard)) onClose();
  }

  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && dismiss()}
      title={addon ? words.editTitle : words.addTitle}
      description={words.body}
      isLocked={isBusy}
      footer={
        <>
          <Button variant="outline" disabled={isBusy} onClick={onClose}>
            {words.cancel}
          </Button>
          <Button type="submit" form="tour-addon" variant="dark" disabled={isBusy}>
            {words.save}
          </Button>
        </>
      }
    >
      <form
        ref={container}
        id="tour-addon"
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
      >
        <AddonFields
          form={form}
          errors={errors}
          onChange={(patch) => {
            setForm((current) => ({ ...current, ...patch }));
            setErrors({});
          }}
        />
      </form>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          <ActionError error={error} />
        </p>
      ) : null}
    </Dialog>
  );
}
