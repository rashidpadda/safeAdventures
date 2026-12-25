import { Injectable } from '@nestjs/common';
import type { Manifest } from '@safeadventures/shared';
import { ManifestRepository } from './manifest.repository';

@Injectable()
export class ManifestService {
  constructor(private readonly repository: ManifestRepository) {}

  /** One line for each trip on the day, in the order the departures leave. */
  async manifest(date: string): Promise<Manifest> {
    const orders = await this.repository.ordersOn(date);
    return orders
      .flatMap((order) =>
        order.items
          .filter((item) => item.date === date)
          .map(({ title, variantName, slot, pax }) => ({
            orderId: String(order._id),
            reference: order.reference,
            guestName: order.contact.name,
            phone: order.contact.phone,
            title: title.en,
            variant: variantName.en,
            slot,
            pax: { adult: pax.adult, child: pax.child, infant: pax.infant },
            pickup: order.pickup ?? '',
          })),
      )
      .sort((a, b) => a.slot.localeCompare(b.slot));
  }
}
