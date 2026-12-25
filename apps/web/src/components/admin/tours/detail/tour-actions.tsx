'use client';

import { ActionError } from '@/components/admin/ui/action-error';
import type { Product } from '@safeadventures/shared';
import { useState } from 'react';
import { kitStrings } from '@/components/admin/ui/strings';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { Button } from '@/components/ui/button';
import { useRouter } from '@/i18n/routing';
import { toursClient } from '../tours-client';
import { DeleteTourDialog } from './delete-tour-dialog';
import { tourDetailStrings as words } from './strings';

const REFUSALS: Partial<Record<string, string>> = {
  version_conflict: kitStrings.versionConflict,
  no_priced_package: words.noPricedPackage,
};

/** Show or hide, copy and delete. One change at a time; a failure is shown beside the buttons. */
export function TourActions({
  tour,
  isUnsaved,
  onChanged,
}: {
  tour: Product;
  /** Copying or deleting now would silently drop the edits. */
  isUnsaved: boolean;
  onChanged: () => void;
}) {
  const router = useRouter();
  const { isBusy, error, run } = useClientAction();
  const [isDeleting, setDeleting] = useState(false);
  const [refusal, setRefusal] = useState<string>();
  const isLive = tour.status === 'published';
  const isBlocked = isBusy || isUnsaved;

  async function toggle() {
    const result = await run(async () =>
      (await toursClient()).update(tour.id, {
        status: isLive ? 'hidden' : 'published',
        updatedAt: tour.updatedAt,
      }),
    );
    const isOutdated = result?.ok === false && result.error === 'refused';
    setRefusal(isOutdated ? result.reason : undefined);
    if (result?.ok || isOutdated) onChanged();
  }

  async function copy() {
    const result = await run(async () => (await toursClient()).duplicate(tour.id));
    if (result?.ok) router.push(`/admin/products/${result.data.id}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" disabled={isBlocked} onClick={() => void toggle()}>
        {isLive ? words.hide : words.show}
      </Button>
      <Button variant="outline" size="sm" disabled={isBlocked} onClick={() => void copy()}>
        {words.copy}
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="text-danger"
        disabled={isBlocked}
        onClick={() => setDeleting(true)}
      >
        {words.delete}
      </Button>
      {isDeleting ? <DeleteTourDialog tour={tour} onClose={() => setDeleting(false)} /> : null}
      {isUnsaved ? <p className="w-full text-sm text-ink-muted">{words.saveFirst}</p> : null}
      {error ? (
        <p role="alert" className="w-full text-sm font-medium text-danger">
          <ActionError error={error} message={refusal && REFUSALS[refusal]} />
        </p>
      ) : null}
    </div>
  );
}
