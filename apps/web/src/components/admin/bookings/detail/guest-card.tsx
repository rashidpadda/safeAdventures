'use client';

import { formatMoney, type OrderDetail } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { useMediaQuery } from '@/components/admin/ui/use-media-query';
import { buttonVariants } from '@/components/ui/button';
import { contactLinks } from './detail-view';
import { detailStrings as words } from './strings';

const LINK = 'inline-flex min-h-11 items-center break-all text-end font-bold';

/** Phone, email and pickup, as the mobile board's card. */
function ContactList({ order }: { order: OrderDetail }) {
  const links = contactLinks(order.contact);
  const rows = [
    [
      words.phone,
      <a key="phone" className={LINK} href={links.call}>
        {order.contact.phone}
      </a>,
    ],
    [
      words.emailLabel,
      <a key="email" className={LINK} href={links.email}>
        {order.contact.email}
      </a>,
    ],
    [words.pickupHotel, <strong key="pickup">{order.pickup || words.noPickup}</strong>],
  ] as const;
  return (
    <dl className="text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex min-h-11 items-center justify-between gap-4">
          <dt className="shrink-0 text-ink-muted">{label}</dt>
          <dd className="min-w-0 break-words text-end">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Who booked and what they have spent with us. */
function Profile({ order }: { order: OrderDetail }) {
  const { contact, customer } = order;
  const links = contactLinks(contact);
  const action = buttonVariants({ variant: 'outline', size: 'sm' });
  return (
    <>
      <p className="break-words text-lg font-extrabold">{contact.name}</p>
      <p className="text-sm text-ink-muted">
        {customer.bookings > 1 ? words.returning(customer.bookings) : words.firstBooking}
      </p>
      <p className="mt-3 break-all text-sm">{contact.email}</p>
      <p className="text-sm">{contact.phone}</p>
      <p className="mt-1 break-words text-sm">
        {words.pickupHotel}: <strong>{order.pickup || words.noPickup}</strong>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a className={action} href={links.call}>
          {words.call}
        </a>
        <a className={action} href={links.email}>
          {words.email}
        </a>
      </div>
      <p className="mt-4 flex justify-between gap-3 border-t border-line pt-3 text-sm">
        {words.spend}
        <strong>{formatMoney(customer.spendMinor, 'AED', 'en')}</strong>
      </p>
    </>
  );
}

/** On phones the header already names the guest and has the buttons. */
export function GuestCard({ order }: { order: OrderDetail }) {
  const isPhone = useMediaQuery('(max-width: 639px)');
  return (
    <Card title={words.customer}>
      {isPhone ? <ContactList order={order} /> : <Profile order={order} />}
    </Card>
  );
}
