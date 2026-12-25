'use client';

import { ActionError } from '@/components/admin/ui/action-error';
import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/admin/ui/dialog';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { useRefusedFocus } from '@/components/admin/ui/use-refused-focus';
import { Button } from '@/components/ui/button';
import {
  emptyPackageForm,
  newPackageOf,
  type PackageErrors,
  type PackageForm,
} from '../draft/package-form';
import { packageStrings as words } from '../draft/package-strings';
import { toursClient } from '../tours-client';
import { PackageFields } from './package-fields';

/** Mounted while open. It saves by itself and leaves the page's draft alone. */
export function AddPackageDialog({
  tourId,
  onClose,
  onAdded,
}: {
  tourId: string;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [form, setForm] = useState(emptyPackageForm);
  const [errors, setErrors] = useState<PackageErrors>({});
  const { isBusy, error, run } = useClientAction();
  const { container: fields, refuse } = useRefusedFocus<HTMLFormElement>();

  function change(patch: Partial<PackageForm>) {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) =>
      Object.fromEntries(Object.entries(current).filter(([field]) => !(field in patch))),
    );
  }

  /** Escape, the close button or a click outside must not throw away a filled form unasked. */
  function dismiss() {
    const isFilled = JSON.stringify(form) !== JSON.stringify(emptyPackageForm());
    if (!isFilled || window.confirm(words.discardNew)) onClose();
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const { request, errors: found } = newPackageOf(form);
    setErrors(found);
    if (!request) return refuse();
    const result = await run(async () => (await toursClient()).createVariant(tourId, request));
    if (result?.ok) onAdded();
  }

  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && dismiss()}
      title={words.addTitle}
      description={words.addBody}
      isLocked={isBusy}
      footer={
        <>
          <Button variant="outline" disabled={isBusy} onClick={onClose}>
            {words.cancel}
          </Button>
          <Button type="submit" form="add-package" variant="dark" disabled={isBusy}>
            {words.add}
          </Button>
        </>
      }
    >
      <form ref={fields} id="add-package" noValidate onSubmit={(event) => void handleSubmit(event)}>
        <PackageFields
          idPrefix="new-package"
          variant={{ prices: [] }}
          form={form}
          errors={errors}
          mayPrice
          switches={['allowChild', 'allowInfant']}
          onChange={change}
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
