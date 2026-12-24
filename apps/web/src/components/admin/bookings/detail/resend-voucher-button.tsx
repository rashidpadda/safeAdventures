'use client';

import { Mail } from 'lucide-react';
import { useState } from 'react';
import { kitStrings } from '@/components/admin/ui/strings';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { Button } from '@/components/ui/button';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { bookingsClient } from '../bookings-client';
import { detailStrings as words } from './strings';

/** Says what really happened: the answer tells whether anything was sent. */
export function ResendVoucherButton({
  orderId,
  isCompact,
}: {
  orderId: string;
  /** One of the phone's row of equal buttons. */
  isCompact: boolean;
}) {
  const [isSent, setSent] = useState<boolean | null>(null);
  const { isBusy, error, run } = useClientAction();

  async function handleResend() {
    setSent(null);
    const result = await run(async () => (await bookingsClient()).resendVoucher(orderId));
    if (result?.ok) setSent(result.data.sent);
  }

  return (
    <div className={`flex flex-col gap-1 ${isCompact ? 'items-stretch' : 'items-end'}`}>
      <Button
        variant="outline"
        size="sm"
        className={isCompact ? 'px-2' : undefined}
        aria-label={words.resend}
        disabled={isBusy}
        onClick={() => void handleResend()}
      >
        <Mail className="h-4 w-4" aria-hidden />
        {isCompact ? words.voucher : words.resend}
      </Button>
      <p role="status" className="text-xs text-ink-muted">
        {isSent === null ? null : words.voucherOutcome(isSent, isMockDataEnabled)}
        {error ? kitStrings.actionErrors[error] : null}
      </p>
    </div>
  );
}
