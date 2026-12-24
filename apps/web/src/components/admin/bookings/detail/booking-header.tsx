'use client';

import { gulfDate, type OrderDetail } from '@safeadventures/shared';
import { ChevronLeft, MessageCircle, Phone } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatMoment } from '@/components/admin/ui/format-date';
import { PageHeader } from '@/components/admin/ui/page-header';
import { StatusPill } from '@/components/admin/ui/status-pill';
import { useMediaQuery } from '@/components/admin/ui/use-media-query';
import { buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { paymentLabel, statusViewOf } from '../status-view';
import { contactLinks, guestCountOf } from './detail-view';
import { detailStrings as words } from './strings';

/** Reference, state and the quick actions. `children` adds actions beside WhatsApp. */
export function BookingHeader({ order, children }: { order: OrderDetail; children?: ReactNode }) {
  // Phones lead with the guest's name, as on the mobile board; wider screens with the reference.
  const isPhone = useMediaQuery('(max-width: 639px)');
  const links = contactLinks(order.contact);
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
        eyebrow={isPhone ? order.reference : undefined}
        title={isPhone ? order.contact.name : order.reference}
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
              href={links.whatsapp}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle className="h-4 w-4" aria-hidden />
              {words.whatsappGuest}
            </a>
            {isPhone ? (
              <a className={buttonVariants({ variant: 'outline', size: 'sm' })} href={links.call}>
                <Phone className="h-4 w-4" aria-hidden />
                {words.call}
              </a>
            ) : null}
            {children}
          </>
        }
      />
    </div>
  );
}
