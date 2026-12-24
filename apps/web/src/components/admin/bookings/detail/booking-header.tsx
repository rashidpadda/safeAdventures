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
import { cn } from '@/lib/cn';
import { paymentLabel, statusViewOf } from '../status-view';
import { CopyReference } from './copy-reference';
import { contactLinks, guestCountOf } from './detail-view';
import { detailStrings as words } from './strings';

/** WhatsApp, and on phones Call: the guest card has no buttons there. */
function ContactActions({ order, isCompact }: { order: OrderDetail; isCompact: boolean }) {
  const links = contactLinks(order.contact);
  const size = isCompact ? 'px-2' : '';
  return (
    <>
      <a
        className={cn(buttonVariants({ variant: 'whatsapp', size: 'sm' }), size)}
        href={links.whatsapp}
        aria-label={words.whatsappGuest}
        target="_blank"
        rel="noreferrer"
      >
        <MessageCircle className="h-4 w-4 shrink-0" aria-hidden />
        {isCompact ? words.whatsapp : words.whatsappGuest}
      </a>
      {isCompact ? (
        <a
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), size)}
          href={links.call}
        >
          <Phone className="h-4 w-4 shrink-0" aria-hidden />
          {words.call}
        </a>
      ) : null}
    </>
  );
}

/** Reference, state and the quick actions. `children` adds actions beside WhatsApp. */
export function BookingHeader({ order, children }: { order: OrderDetail; children?: ReactNode }) {
  // Phones lead with the guest's name, as on the mobile board; wider screens with the reference.
  const isPhone = useMediaQuery('(max-width: 639px)');
  return (
    <div className="space-y-3">
      <nav aria-label={words.breadcrumb} className="flex flex-wrap items-center gap-2 text-sm">
        <Link
          href="/admin/bookings"
          className="inline-flex min-h-11 items-center gap-1 font-bold text-terracotta-deep"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
          {words.back}
        </Link>
        <span aria-hidden>/</span>
        <span aria-current="page">{order.reference}</span>
        <CopyReference reference={order.reference} />
      </nav>
      <PageHeader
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
          isPhone ? (
            // One row of three equal buttons, as on the mobile board; anything more goes below.
            <div className="grid w-full grid-cols-3 items-start gap-2 [&>*:nth-child(n+4)]:col-span-3">
              <ContactActions order={order} isCompact />
              {children}
            </div>
          ) : (
            <>
              <ContactActions order={order} isCompact={false} />
              {children}
            </>
          )
        }
      />
    </div>
  );
}
