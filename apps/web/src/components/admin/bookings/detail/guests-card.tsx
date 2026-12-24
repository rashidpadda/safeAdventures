import type { OrderDetail } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { detailStrings as words } from './strings';

export function GuestsCard({ order }: { order: OrderDetail }) {
  return (
    <Card title={words.guests}>
      <ul className="divide-y divide-line text-sm">
        {order.travellers.map((traveller, index) => (
          <li key={index} className="flex justify-between gap-3 py-2.5 first:pt-0">
            <span className="break-words font-bold">
              {traveller.firstName} {traveller.lastName}
            </span>
            {traveller.isLead ? <span className="text-ink-muted">{words.leadGuest}</span> : null}
          </li>
        ))}
      </ul>
      {order.requests ? (
        <p className="mt-3 break-words text-sm">
          <strong>{words.requests}:</strong> {order.requests}
        </p>
      ) : null}
    </Card>
  );
}
