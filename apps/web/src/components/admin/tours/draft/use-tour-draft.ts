'use client';

import { updateProductRequestSchema, type Product, type Variant } from '@safeadventures/shared';
import { useStaff } from '@/components/admin/shell/staff-context';
import { useState } from 'react';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { toursClient } from '../tours-client';
import {
  changedFields,
  changesOf,
  fieldErrorsOf,
  withField,
  type DraftField,
  type FieldErrors,
  type TourEdits,
} from './tour-changes';
import { canShowPhoto } from './photo-check';
import { packageStrings } from './package-strings';
import { draftStrings } from './strings';
import { usePackageDrafts } from './use-package-drafts';
import { withoutBlankRows } from './list-edits';

/** The tour with these packages as the server now holds them; their price rules stay. */
function withPackages(tour: Product, saved: readonly Variant[]): Product {
  const byId = new Map(saved.map((variant) => [variant.id, variant]));
  return {
    ...tour,
    variants: tour.variants.map((variant) => ({ ...variant, ...byId.get(variant.id) })),
  };
}

/**
 * The unsaved edits of one tour. What counts as a change is worked out against the saved tour, so
 * a value typed back, or one the server now holds, drops out by itself.
 */
export function useTourDraft(tour: Product, onSaved: () => void) {
  // What the server answered to the last save stands until the tour is read again.
  const [answered, setAnswered] = useState<{ read: Product; saved: Product } | null>(null);
  const base = answered?.read === tour ? answered.saved : tour;
  const { permissions } = useStaff();
  const [edits, setEdits] = useState<TourEdits>({});
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSlugTaken, setSlugTaken] = useState(false);
  const [isCheckingPhoto, setCheckingPhoto] = useState(false);
  const { isBusy, error, run, reset } = useClientAction();
  const changes = changesOf(base, edits);
  const packages = usePackageDrafts(base, permissions.includes('pricing.write'));

  function edit<Field extends DraftField>(field: Field, value: Product[Field]) {
    setEdits((current) => withField(base, current, field, value));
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
    let latest: Product | null = null;
    const result = await run(async () => {
      const client = await toursClient();
      if (changedFields(changes).length > 0) {
        // What the server will keep: trimmed, so the saved values are no longer seen as changes.
        const request = updateProductRequestSchema.parse(cleaned);
        const answer = await client.update(tour.id, request);
        if (!answer.ok) return answer;
        latest = answer.data;
        const sent = new Set(Object.keys(changes));
        setEdits((current) =>
          Object.fromEntries(Object.entries(current).filter(([field]) => !sent.has(field))),
        );
      }
      const rest = await packages.saveAll(client);
      if (rest.saved.length > 0) latest = withPackages(latest ?? base, rest.saved);
      return rest.result;
    });
    if (result && !result.ok) {
      setSlugTaken(result.error === 'refused' && result.reason === 'slug_taken');
    }
    // Reading again after nothing was saved would only risk losing what is typed.
    if (latest === null) return;
    setAnswered({ read: tour, saved: latest });
    onSaved();
  }

  return {
    values: { ...base, ...edits },
    saved: base,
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
