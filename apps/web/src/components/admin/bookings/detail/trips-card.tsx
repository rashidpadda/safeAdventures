import { formatMoney, type OrderDetail } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { formatDay, formatMoment } from '@/components/admin/ui/format-date';
import { priceLineLabel } from './detail-view';
import { detailStrings as words } from './strings';

const money = (amountMinor: number) => formatMoney(amountMinor, 'AED', 'en');
const ROW = 'flex items-baseline justify-between gap-4';

/** The charged lines when they were stored; otherwise the extras and the trip total. */
function Prices({ item }: { item: OrderDetail['items'][number] }) {
  return (
    <dl className="mt-3 space-y-1.5 rounded-xl bg-ivory p-4 text-sm">
      {item.priceLines?.map((line) => (
        <div key={line.label} className={ROW}>
          <dt>
            {priceLineLabel(line.quantity, line.label)} × {money(line.unitMinor)}
          </dt>
          <dd className="font-bold">{money(line.totalMinor)}</dd>
        </div>
      ))}
      {item.addons.map((addon) => (
        <div key={addon.name} className={ROW}>
          <dt>{words.extra(addon.name, addon.quantity)}</dt>
        </div>
      ))}
      {item.priceLines ? null : <p className="text-ink-muted">{words.linesNotStored}</p>}
      <div className={`${ROW} border-t border-line pt-2 font-bold`}>
        <dt>{words.tripTotal}</dt>
        <dd>{money(item.lineTotalMinor)}</dd>
      </div>
    </dl>
  );
}

export function TripsCard({ order }: { order: OrderDetail }) {
  return (
    <Card title={words.trips}>
      <ul className="divide-y divide-line">
        {order.items.map((item) => (
          <li key={item.id} className="py-4 first:pt-0 last:pb-0">
            <h3 className="text-base font-bold">{item.title}</h3>
            <p className="text-sm text-ink-muted">{item.variant}</p>
            <p className="mt-2 text-sm font-semibold">
              {formatDay(item.date)} · {words.pickupAt(item.slot)}
            </p>
            <p className="break-words text-sm">{order.pickup || words.noPickup}</p>
            <Prices item={item} />
            <p className="mt-2 text-[13px] font-semibold text-success">
              {item.freeCancellationUntil
                ? words.freeUntil(formatMoment(item.freeCancellationUntil))
                : words.noFree}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
