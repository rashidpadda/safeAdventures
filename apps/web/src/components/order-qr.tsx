'use client';

import { useTranslations } from 'next-intl';

/**
 * The voucher QR. The web has no QR encoder yet (adding one needs the Tech Lead's approval), so
 * until then the box shows the voucher text the driver can read out; the downloaded voucher PDF
 * carries the real QR code.
 */
export function OrderQr({ data, reference }: { data: string; reference: string }) {
  const t = useTranslations('order');
  return (
    <div
      data-placeholder="voucher-qr"
      role="img"
      aria-label={t('qrLabel', { reference })}
      className="grid h-[150px] w-[150px] place-items-center rounded-xl bg-stone p-3 text-center text-xs font-bold leading-snug text-ink"
    >
      <span dir="ltr" className="break-all">
        {data}
      </span>
    </div>
  );
}
