'use client';

import { StatePanel } from '@/components/admin/ui/state-panel';
import { moduleSource } from '@/lib/admin-api/registry';
import { BookingDetailScreen } from './booking-detail-screen';

/** The old admin had no detail screen, so without data for it there is only "not available". */
export function BookingDetailRoute({ orderId }: { orderId: string }) {
  const source = moduleSource('bookings');
  if (source === 'mock' || source === 'live') return <BookingDetailScreen orderId={orderId} />;
  return <StatePanel kind="unavailable" />;
}
