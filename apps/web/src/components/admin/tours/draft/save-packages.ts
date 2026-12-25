/** Sends each changed package in its own request; one that fails does not stop the others. */
import type { UpdateVariantRequest, Variant, VariantRefusal } from '@safeadventures/shared';
import {
  failed,
  refused,
  succeeded,
  type ClientResult,
} from '../../../../lib/admin-api/client-result.ts';
import type { ToursClient } from '../../../../lib/admin-api/tours/client.ts';

export async function savePackages(
  client: Pick<ToursClient, 'updateVariant'>,
  tourId: string,
  changes: readonly { variant: { id: string }; request: UpdateVariantRequest }[],
) {
  const saved: Variant[] = [];
  const failedIds: string[] = [];
  let failure: ClientResult<null, VariantRefusal> | null = null;
  for (const { variant, request } of changes) {
    const result = await client.updateVariant(tourId, variant.id, request);
    if (result.ok) saved.push(result.data);
    else {
      failedIds.push(variant.id);
      // A refusal the contract names is passed on, so the screen can say what happened.
      if (result.error !== 'refused') failure ??= failed(result.error);
      else failure ??= result.reason ? refused(result.reason) : failed('unknown');
    }
  }
  return { saved, failedIds, result: failure ?? succeeded(null) };
}

/**
 * The packages whose edits are done with: those sent without failing, and those with nothing left
 * to send because the latest read already holds what was typed.
 */
export function settledIds(
  latest: readonly { id: string }[],
  changes: readonly { variant: { id: string } }[],
  failedIds: readonly string[],
) {
  const waiting = new Set(failedIds);
  const sent = new Set(changes.map(({ variant }) => variant.id));
  return latest.map(({ id }) => id).filter((id) => !sent.has(id) || !waiting.has(id));
}
