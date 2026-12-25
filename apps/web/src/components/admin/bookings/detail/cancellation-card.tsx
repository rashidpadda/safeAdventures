import type { OrderDetail } from '@safeadventures/shared';
import type { ReactNode } from 'react';
import { Card } from '@/components/admin/ui/card';
import { formatMoment } from '@/components/admin/ui/format-date';
import { detailStrings as words } from './strings';

/** Each trip's free window. `children` is where the cancel action goes. */
export function CancellationCard({
  order,
  children,
}: {
  order: OrderDetail;
  children?: ReactNode;
}) {
  return (
    <Card title={words.cancellation}>
      <dl className="space-y-2 text-sm">
        {order.items.map((item) => (
          <div key={item.id} className="flex justify-between gap-4">
            <dt>{item.title}</dt>
            <dd className="text-end font-semibold">
              {item.freeCancellationUntil
                ? words.freeUntil(formatMoment(item.freeCancellationUntil))
                : words.noFree}
            </dd>
          </div>
        ))}
      </dl>
      {order.cancelReason ? (
        <p className="mt-3 break-words text-sm">
          <strong>{words.cancelledBecause}:</strong> {order.cancelReason}
        </p>
      ) : null}
      {children}
    </Card>
  );
}
