'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { formatMoney } from '@safeadventures/shared';
import { X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { refundPreview } from '@/lib/trip-dates';
import { authFetch, ensureSession } from '@/lib/session';
import type { AccountOrder } from './account-shell';
import { WhatsAppLink } from './site-settings';
import { Button } from './ui/button';

type CancelProblem = 'closed' | 'busy' | 'failed';

/** A booking whose money is still being confirmed or moved is not one that cannot be cancelled. */
const STILL_MOVING = ['REFUND_UNCONFIRMED', 'CANCEL_IN_PROGRESS'];

async function problemOf(response: Response): Promise<CancelProblem> {
  if (response.status !== 409) return 'failed';
  const body = (await response.json().catch(() => ({}))) as { code?: string; message?: string };
  const isMoving = [body.code, body.message].some((word) => STILL_MOVING.includes(word ?? ''));
  return isMoving ? 'busy' : 'closed';
}

/**
 * Cancel a booking: shows what the shared cancellation rule would refund right now, then asks for an
 * explicit confirmation before calling `POST /v1/orders/:id/cancel`. Outside the window the dialog
 * says so and offers no confirm button (the server refuses the cancel too).
 */
export function CancelDialog({
  order,
  open,
  onOpenChange,
  onCancelled,
}: {
  order: AccountOrder;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCancelled: () => void;
}) {
  const t = useTranslations('cancelDialog');
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<CancelProblem | null>(null);
  const preview = refundPreview(order, new Date());
  const money = (minor: number) => formatMoney(minor, 'AED', locale);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      // Sign-in is optional on this route: an expired access cookie gives 403, never 401.
      await ensureSession();
      const response = await authFetch(`/v1/orders/${encodeURIComponent(order.id)}/cancel`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      });
      if (response.ok) {
        onOpenChange(false);
        onCancelled();
      } else setProblem(await problemOf(response));
    } catch {
      setProblem('failed');
    } finally {
      setBusy(false);
    }
  }

  const outcome = !preview.allowed
    ? t('closed')
    : preview.unpaid
      ? t('unpaid')
      : preview.refundMinor >= order.totals.totalMinor
        ? t('full', { amount: money(preview.refundMinor) })
        : preview.refundMinor > 0
          ? t('partial', {
              amount: money(preview.refundMinor),
              total: money(order.totals.totalMinor),
            })
          : t('none');

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/50 motion-safe:animate-[fade-in_0.2s_ease-out]" />
        <Dialog.Content
          aria-describedby="cancel-outcome"
          className="fixed inset-x-4 top-1/2 z-50 mx-auto max-w-md -translate-y-1/2 rounded-3xl bg-surface p-6 shadow-card focus:outline-none"
        >
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="text-xl font-extrabold text-ink">
              {t('title', { reference: order.reference })}
            </Dialog.Title>
            <Dialog.Close
              aria-label={t('close')}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-stone text-ink"
            >
              <X className="h-5 w-5" aria-hidden />
            </Dialog.Close>
          </div>
          <p id="cancel-outcome" className="mt-3 text-[15px] leading-relaxed text-ink">
            {outcome}
          </p>
          {!preview.allowed ? (
            <p className="mt-2 text-sm text-ink-muted">
              {t('askUs')}{' '}
              <WhatsAppLink
                message={t('whatsappMessage', { reference: order.reference })}
                className="inline-flex min-h-11 items-center font-bold text-terracotta-deep underline underline-offset-4"
              >
                {t('whatsapp')}
              </WhatsAppLink>
            </p>
          ) : (
            <p className="mt-2 text-sm text-ink-muted">{t('final')}</p>
          )}
          {problem ? (
            <p role="alert" className="mt-3 text-sm font-medium text-danger">
              {t(problem)}
            </p>
          ) : null}
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Dialog.Close asChild>
              <Button variant="ghost" className="h-12 bg-stone text-ink hover:bg-line">
                {preview.allowed ? t('keep') : t('done')}
              </Button>
            </Dialog.Close>
            {preview.allowed ? (
              <Button
                variant="dark"
                className="h-12"
                disabled={busy}
                onClick={() => void confirm()}
              >
                {busy ? t('wait') : t('confirm')}
              </Button>
            ) : null}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
