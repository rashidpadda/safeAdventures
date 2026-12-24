'use client';

import { updateProductRequestSchema, type Product } from '@safeadventures/shared';
import { useState } from 'react';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { toursClient } from '../tours-client';
import {
  changedFields,
  changesOf,
  fieldErrorsOf,
  type DraftField,
  type FieldErrors,
  type TourEdits,
} from './tour-changes';
import { canShowPhoto } from './photo-check';
import { packageStrings } from './package-strings';
import { draftStrings } from './strings';
import { usePackageDrafts } from './use-package-drafts';
import { withoutBlankRows } from './list-edits';

/**
 * The unsaved edits of one tour. What counts as a change is worked out against the saved tour, so
 * a value typed back, or one the server now holds, drops out by itself.
 */
export function useTourDraft(tour: Product, onSaved: () => void) {
  const [edits, setEdits] = useState<TourEdits>({});
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSlugTaken, setSlugTaken] = useState(false);
  const [isCheckingPhoto, setCheckingPhoto] = useState(false);
  const { isBusy, error, run, reset } = useClientAction();
  const changes = changesOf(tour, edits);
  const packages = usePackageDrafts(tour);

  function edit<Field extends DraftField>(field: Field, value: Product[Field]) {
    setEdits((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSlugTaken(false);
  }

  function discard() {
    setEdits({});
    setErrors({});
    setSlugTaken(false);
    packages.discard();
    reset();
  }

  async function save() {
    const cleaned = withoutBlankRows(changes);
    const found = fieldErrorsOf(cleaned);
    setErrors(found);
    // Everything is checked before anything is sent.
    const arePackagesFine = packages.check();
    if (Object.keys(found).length > 0 || !arePackagesFine) return;
    if (cleaned.imageKey !== undefined) {
      setCheckingPhoto(true);
      const isShowable = await canShowPhoto(cleaned.imageKey);
      setCheckingPhoto(false);
      if (!isShowable) return setErrors({ imageKey: draftStrings.photoNotLoaded });
    }
    let savedCount = 0;
    const result = await run(async () => {
      const client = await toursClient();
      if (changedFields(changes).length > 0) {
        // What the server will keep: trimmed, so the saved values are no longer seen as changes.
        const request = updateProductRequestSchema.parse(cleaned);
        const saved = await client.update(tour.id, request);
        if (!saved.ok) return saved;
        savedCount += 1;
        setEdits(request);
      }
      const rest = await packages.saveAll(client);
      savedCount += rest.savedCount;
      return rest.result;
    });
    if (result && !result.ok) {
      setSlugTaken(result.error === 'refused' && result.reason === 'slug_taken');
    }
    // Reading again after nothing was saved would only risk losing what is typed.
    if (savedCount > 0) onSaved();
  }

  return {
    values: { ...tour, ...edits },
    saved: tour,
    changedNames: [
      ...changedFields(changes).map((field) => draftStrings.fields[field]),
      ...packages.changes.map(({ variant }) => packageStrings.changed(variant.name.en)),
    ],
    markedNames: [
      ...changedFields(changes)
        .filter((field) => errors[field])
        .map((field) => draftStrings.fields[field]),
      ...packages.changes
        .filter(({ variant }) => Object.keys(packages.errors[variant.id] ?? {}).length > 0)
        .map(({ variant }) => packageStrings.changed(variant.name.en)),
    ],
    packages,
    errors,
    isBusy: isBusy || isCheckingPhoto,
    error,
    isSlugTaken,
    edit,
    discard,
    save,
  };
}

export type TourDraft = ReturnType<typeof useTourDraft>;
