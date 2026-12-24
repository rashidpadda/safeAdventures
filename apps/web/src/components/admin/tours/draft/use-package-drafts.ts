'use client';

import type { Product, Variant } from '@safeadventures/shared';
import { useState } from 'react';
import type { ToursClient } from '@/lib/admin-api/tours/client';
import { formOf, packageChangeOf, type PackageErrors, type PackageForm } from './package-form';
import { savePackages } from './save-packages';

type Package = Product['variants'][number];

/** The unsaved edits of a tour's packages. Each changed package is its own request. */
export function usePackageDrafts(tour: Product) {
  const [forms, setForms] = useState<Record<string, PackageForm>>({});
  const [errors, setErrors] = useState<Record<string, PackageErrors>>({});
  const [unsavedIds, setUnsavedIds] = useState<readonly string[]>([]);

  const formFor = (variant: Package) => forms[variant.id] ?? formOf(variant);
  const changes = tour.variants.flatMap((variant) => {
    const change = packageChangeOf(variant, formFor(variant));
    return change ? [{ variant, ...change }] : [];
  });

  function edit(variant: Variant & Package, patch: Partial<PackageForm>) {
    setForms((current) => ({
      ...current,
      [variant.id]: { ...(current[variant.id] ?? formOf(variant)), ...patch },
    }));
    setErrors((current) => ({ ...current, [variant.id]: {} }));
    setUnsavedIds((current) => current.filter((id) => id !== variant.id));
  }

  function discard() {
    setForms({});
    setErrors({});
    setUnsavedIds([]);
  }

  /** Marks what is wrong. True when every changed package may be sent. */
  function check() {
    setErrors(Object.fromEntries(changes.map(({ variant, errors: found }) => [variant.id, found])));
    return changes.every((change) => Object.keys(change.errors).length === 0);
  }

  /** Sends the changed packages. The ones that fail stay unsaved. */
  async function saveAll(client: ToursClient) {
    const { saved, failedIds, result } = await savePackages(client, tour.id, changes);
    // As the server now holds them, so they stop counting once the tour is read again.
    setForms((current) => ({
      ...current,
      ...Object.fromEntries(saved.map((variant) => [variant.id, formOf(variant)])),
    }));
    setUnsavedIds(failedIds);
    return { result, savedCount: saved.length };
  }

  return { formFor, edit, discard, check, saveAll, changes, errors, unsavedIds };
}

export type PackageDrafts = ReturnType<typeof usePackageDrafts>;
