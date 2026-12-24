'use client';

import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/admin/ui/dialog';
import { kitStrings } from '@/components/admin/ui/strings';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { Button } from '@/components/ui/button';
import { emptyPackageForm, newPackageOf, type PackageErrors } from '../draft/package-form';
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

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const { request, errors: found } = newPackageOf(form);
    setErrors(found);
    if (!request) return;
    const result = await run(async () => (await toursClient()).createVariant(tourId, request));
    if (result?.ok) onAdded();
  }

  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && onClose()}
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
      <form id="add-package" noValidate onSubmit={(event) => void handleSubmit(event)}>
        <PackageFields
          idPrefix="new-package"
          variant={{ prices: [] }}
          form={form}
          errors={errors}
          mayPrice
          switches={['allowChild', 'allowInfant']}
          onChange={(patch) => setForm((current) => ({ ...current, ...patch }))}
        />
      </form>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {kitStrings.actionErrors[error]}
        </p>
      ) : null}
    </Dialog>
  );
}
