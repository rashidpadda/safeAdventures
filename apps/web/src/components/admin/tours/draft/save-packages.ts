/** Sends each changed package in its own request; one that fails does not stop the others. */
import type { UpdateVariantRequest, Variant } from '@safeadventures/shared';
import { failed, succeeded, type ClientResult } from '../../../../lib/admin-api/client-result.ts';
import type { ToursClient } from '../../../../lib/admin-api/tours/client.ts';

export async function savePackages(
  client: Pick<ToursClient, 'updateVariant'>,
  tourId: string,
  changes: readonly { variant: { id: string }; request: UpdateVariantRequest }[],
) {
  const saved: Variant[] = [];
  const failedIds: string[] = [];
  let failure: ClientResult<null> | null = null;
  for (const { variant, request } of changes) {
    const result = await client.updateVariant(tourId, variant.id, request);
    if (result.ok) saved.push(result.data);
    else {
      failedIds.push(variant.id);
      failure ??= failed(result.error === 'refused' ? 'unknown' : result.error);
    }
  }
  return { saved, failedIds, result: failure ?? succeeded(null) };
}
