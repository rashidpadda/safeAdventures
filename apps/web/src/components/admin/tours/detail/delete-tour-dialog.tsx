'use client';

import { ActionError } from '@/components/admin/ui/action-error';
import type { Product } from '@safeadventures/shared';
import { Dialog } from '@/components/admin/ui/dialog';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { Button } from '@/components/ui/button';
import { useRouter } from '@/i18n/routing';
import { toursClient } from '../tours-client';
import { tourDetailStrings as words } from './strings';

/** Mounted while open. Deleting cannot be undone from the admin, so it asks first. */
export function DeleteTourDialog({ tour, onClose }: { tour: Product; onClose: () => void }) {
  const router = useRouter();
  const { isBusy, error, run } = useClientAction();

  async function remove() {
    const result = await run(async () => (await toursClient()).remove(tour.id));
    if (result?.ok) router.replace('/admin/products');
  }

  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={words.deleteTitle(tour.title.en)}
      description={words.deleteBody}
      isLocked={isBusy}
      footer={
        <>
          <Button variant="outline" disabled={isBusy} onClick={onClose}>
            {words.keep}
          </Button>
          <Button variant="dark" disabled={isBusy} onClick={() => void remove()}>
            {words.confirmDelete}
          </Button>
        </>
      }
    >
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          <ActionError error={error} />
        </p>
      ) : null}
    </Dialog>
  );
}
