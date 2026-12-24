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
import { draftStrings } from './strings';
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

  function edit<Field extends DraftField>(field: Field, value: Product[Field]) {
    setEdits((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSlugTaken(false);
  }

  function discard() {
    setEdits({});
    setErrors({});
    setSlugTaken(false);
    reset();
  }

  async function save() {
    const cleaned = withoutBlankRows(changes);
    const found = fieldErrorsOf(cleaned);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (cleaned.imageKey !== undefined) {
      setCheckingPhoto(true);
      const isShowable = await canShowPhoto(cleaned.imageKey);
      setCheckingPhoto(false);
      if (!isShowable) return setErrors({ imageKey: draftStrings.photoNotLoaded });
    }
    // What the server will keep: trimmed, so the saved values are no longer seen as changes.
    const request = updateProductRequestSchema.parse(cleaned);
    const result = await run(async () => (await toursClient()).update(tour.id, request));
    if (!result?.ok) {
      setSlugTaken(result?.error === 'refused' && result.reason === 'slug_taken');
      return;
    }
    setEdits(request);
    onSaved();
  }

  return {
    values: { ...tour, ...edits },
    saved: tour,
    changed: changedFields(changes),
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
