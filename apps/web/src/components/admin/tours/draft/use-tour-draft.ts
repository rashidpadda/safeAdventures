'use client';

import type { Product, Variant } from '@safeadventures/shared';
import { useStaff } from '@/components/admin/shell/staff-context';
import { useState } from 'react';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { toursClient } from '../tours-client';
import {
  changedFields,
  changesOf,
  fieldErrorsOf,
  fromsAfter,
  rebasedEdits,
  withField,
  type DraftField,
  type FieldErrors,
  type TourEdits,
  type TourFroms,
} from './tour-changes';
import { canShowPhoto } from './photo-check';
import { packageStrings } from './package-strings';
import { draftStrings } from './strings';
import { planSave } from './save-plan';
import { usePackageDrafts } from './use-package-drafts';
import { succeeded } from '@/lib/admin-api/client-result';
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
  const [typed, setTyped] = useState<{ edits: TourEdits; froms: TourFroms }>({
    edits: {},
    froms: {},
  });
  // Carried onto the latest read, so an older value of an untouched language never comes back.
  const edits = rebasedEdits(typed.edits, typed.froms, base);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSlugTaken, setSlugTaken] = useState(false);
  // Someone else saved between the read and the write of the last save.
  const [isStale, setStale] = useState(false);
  const [isBelowTaken, setBelowTaken] = useState(false);
  // The last priced package of a published tour was to be switched off.
  const [isLastPriced, setLastPriced] = useState(false);
  // Lists the last save left out because someone else had changed them.
  const [conflicts, setConflicts] = useState<readonly DraftField[]>([]);
  const [isCheckingPhoto, setCheckingPhoto] = useState(false);
  const { isBusy, error, run, reset } = useClientAction();
  const changes = changesOf(base, edits);
  const packages = usePackageDrafts(base, permissions.includes('pricing.write'));

  function edit<Field extends DraftField>(field: Field, value: Product[Field]) {
    setTyped((current) => ({
      edits: withField(base, rebasedEdits(current.edits, current.froms, base), field, value),
      froms: fromsAfter(current.edits, current.froms, field, base),
    }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSlugTaken(false);
  }

  function discard() {
    setTyped({ edits: {}, froms: {} });
    setErrors({});
    setSlugTaken(false);
    setStale(false);
    setBelowTaken(false);
    setLastPriced(false);
    setConflicts([]);
    packages.discard();
    reset();
  }

  function dropEdits(fields: readonly string[]) {
    setTyped((current) => ({
      ...current,
      edits: Object.fromEntries(
        Object.entries(current.edits).filter(([field]) => !fields.includes(field)),
      ),
    }));
  }

  /** Gives up the edits to the lists that were left out; the screen then shows the saved ones. */
  function discardConflicts() {
    dropEdits(conflicts);
    setConflicts([]);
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
    setConflicts([]);
    setStale(false);
    setBelowTaken(false);
    setLastPriced(false);
    const result = await run(async () => {
      const client = await toursClient();
      // Read again before sending a text: someone may have changed its other language.
      const hasFields = changedFields(changes).length > 0;
      const hasNames = packages.changes.some(({ request }) => request.name !== undefined);
      const read = hasFields || hasNames ? await client.get(tour.id) : null;
      if (read && !read.ok) return read;
      if (hasFields && read) {
        const plan = planSave(typed.edits, typed.froms, read.data);
        setConflicts(plan.conflicts);
        setErrors(plan.errors);
        if (Object.keys(plan.errors).length > 0) return succeeded(null);
        const answer = plan.request ? await client.update(tour.id, plan.request) : read;
        if (!answer.ok) return answer;
        latest = answer.data;
        dropEdits(plan.sent);
      }
      const rest = await packages.saveAll(client, read?.data.variants);
      if (rest.saved.length > 0) latest = withPackages(latest ?? read?.data ?? base, rest.saved);
      // Nothing left to send: show the read, which already holds what was typed.
      else if (rest.result.ok) latest ??= read?.data ?? null;
      return rest.result;
    });
    if (result && !result.ok) {
      const reason = result.error === 'refused' ? result.reason : undefined;
      setSlugTaken(reason === 'slug_taken');
      setStale(reason === 'version_conflict');
      setBelowTaken(reason === 'below_taken');
      setLastPriced(reason === 'no_priced_package');
      // Read again, so the next save is made on what is there now. The edits stay.
      if (reason === 'version_conflict') onSaved();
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
    isStale,
    isBelowTaken,
    isLastPriced,
    conflictNames: conflicts
      .filter((field) => field in changes)
      .map((field) => draftStrings.fields[field]),
    discardConflicts,
    edit,
    discard,
    save,
  };
}

export type TourDraft = ReturnType<typeof useTourDraft>;
