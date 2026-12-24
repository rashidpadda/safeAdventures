import { formatMoney, type OrderDetail } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { contactLinks } from './detail-view';
import { detailStrings as words } from './strings';

/** Who booked, how to reach them, and what they have spent with us. */
export function GuestCard({ order }: { order: OrderDetail }) {
  const { contact, customer } = order;
  const links = contactLinks(contact);
  const action = buttonVariants({ variant: 'outline', size: 'sm' });
  return (
    <Card title={words.customer}>
      <p className="break-words text-lg font-extrabold">{contact.name}</p>
      <p className="text-sm text-ink-muted">
        {customer.bookings > 1 ? words.returning(customer.bookings) : words.firstBooking}
      </p>
      <p className="mt-3 break-all text-sm">{contact.email}</p>
      <p className="text-sm">{contact.phone}</p>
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
    </Card>
  );
}
