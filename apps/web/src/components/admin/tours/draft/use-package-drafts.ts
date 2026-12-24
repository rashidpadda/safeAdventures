'use client';

import type { Product } from '@safeadventures/shared';
import { useState } from 'react';
import type { ToursClient } from '@/lib/admin-api/tours/client';
import {
  mergedForm,
  packageChangeOf,
  withEdit,
  type PackageEdit,
  type PackageErrors,
} from './package-form';
import { savePackages, settledIds } from './save-packages';

type Package = Product['variants'][number];

/** The unsaved edits of a tour's packages. Each changed package is its own request. */
export function usePackageDrafts(tour: Product, mayPrice: boolean) {
  // Only the boxes the person changed, never a copy of the whole package.
  const [edits, setEdits] = useState<Record<string, PackageEdit>>({});
  const [errors, setErrors] = useState<Record<string, PackageErrors>>({});
  const [unsavedIds, setUnsavedIds] = useState<readonly string[]>([]);

  const formFor = (variant: Package) => mergedForm(variant, edits[variant.id]);
  const changesOn = (variants: readonly Package[]) =>
    variants.flatMap((variant) => {
      const change = packageChangeOf(variant, formFor(variant), mayPrice);
      return change ? [{ variant, ...change }] : [];
    });
  const changes = changesOn(tour.variants);

  function edit(variant: Package, patch: PackageEdit) {
    setEdits((current) => ({
      ...current,
      [variant.id]: withEdit(variant, current[variant.id] ?? {}, patch),
    }));
    setErrors((current) => ({ ...current, [variant.id]: {} }));
    setUnsavedIds((current) => current.filter((id) => id !== variant.id));
  }

  function discard() {
    setEdits({});
    setErrors({});
    setUnsavedIds([]);
  }

  /** Marks what is wrong. True when every changed package may be sent. */
  function check() {
    setErrors(Object.fromEntries(changes.map(({ variant, errors: found }) => [variant.id, found])));
    return changes.every((change) => Object.keys(change.errors).length === 0);
  }

  /**
   * Sends the changed packages, worked out on `latest`, the packages as just read. The ones that
   * fail stay unsaved.
   */
  async function saveAll(client: ToursClient, latest: readonly Package[] = tour.variants) {
    const pending = changesOn(latest);
    const { saved, failedIds, result } = await savePackages(client, tour.id, pending);
    const done = new Set(settledIds(latest, pending, failedIds));
    setEdits((current) =>
      Object.fromEntries(Object.entries(current).filter(([id]) => !done.has(id))),
    );
    setUnsavedIds(failedIds);
    return { result, saved };
  }

  return { formFor, edit, discard, check, saveAll, changes, errors, unsavedIds };
}

export type PackageDrafts = ReturnType<typeof usePackageDrafts>;
