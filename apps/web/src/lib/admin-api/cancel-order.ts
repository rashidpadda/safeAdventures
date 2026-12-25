/** `POST /v1/admin/orders/:id/cancel`. The screen shows only what the API confirms. */
import { z } from 'zod';
import { authFetch } from '../session.ts';

export type CancelResult =
  /** `refundMinor` is null when the API reports no amount (the order was already closed). */
  | { ok: true; status: string; refundMinor: number | null }
  /** `refused`: nothing changed. `unknown`: the cancellation may or may not have happened. */
  | { ok: false; reason: 'refused' | 'unknown' };

const cancelledSchema = z.object({
  status: z.string(),
  refundMinor: z.number().int().nonnegative().optional(),
});

export function cancelResultFrom(httpStatus: number, body: unknown): CancelResult {
  if (httpStatus >= 400 && httpStatus < 500) return { ok: false, reason: 'refused' };
  const cancelled = cancelledSchema.safeParse(body);
  if (httpStatus >= 300 || !cancelled.success) return { ok: false, reason: 'unknown' };
  const { status, refundMinor = null } = cancelled.data;
  return { ok: true, status, refundMinor };
}

export async function cancelOrder(orderId: string): Promise<CancelResult> {
  try {
    const response = await authFetch(`/v1/admin/orders/${encodeURIComponent(orderId)}/cancel`, {
      method: 'POST',
    });
    const body: unknown = await response.json().catch(() => null);
    return cancelResultFrom(response.status, body);
  } catch {
    return { ok: false, reason: 'unknown' };
  }
}
