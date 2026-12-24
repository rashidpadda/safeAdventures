import { gulfDate, type OrderDetail } from '@safeadventures/shared';
import { ChevronLeft, MessageCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatMoment } from '@/components/admin/ui/format-date';
import { PageHeader } from '@/components/admin/ui/page-header';
import { StatusPill } from '@/components/admin/ui/status-pill';
import { buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { paymentLabel, statusViewOf } from '../status-view';
import { contactLinks, guestCountOf } from './detail-view';
import { detailStrings as words } from './strings';

/** Reference, state and the quick actions. `children` adds actions beside WhatsApp. */
export function BookingHeader({ order, children }: { order: OrderDetail; children?: ReactNode }) {
  return (
    <div className="space-y-3">
      <Link
        href="/admin/bookings"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-terracotta-deep"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
        {words.back}
      </Link>
      <PageHeader
        title={order.reference}
        description={words.booked(
          formatMoment(order.bookedAt),
          order.items.length,
          guestCountOf(order),
        )}
        badges={
          <>
            <StatusPill {...statusViewOf(order, gulfDate(new Date()))} />
            <StatusPill tone="neutral" label={paymentLabel(order.paymentState)} />
          </>
        }
        actions={
          <>
            <a
              className={buttonVariants({ variant: 'whatsapp', size: 'sm' })}
              href={contactLinks(order.contact).whatsapp}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle className="h-4 w-4" aria-hidden />
              {words.whatsappGuest}
            </a>
            {children}
          </>
        }
      />
    </div>
  );
}
