/** What the detail screen derives from an order. Pure, so it is tested without React. */
import { partyOf, type OrderDetail } from '@safeadventures/shared';
import { detailStrings } from './strings.ts';

export function guestCountOf(order: Pick<OrderDetail, 'items'>): number {
  const { adult, child, infant } = partyOf(order.items);
  return adult + child + infant;
}

export interface Activity {
  createdAt: string;
  title: string;
  by: string;
  text?: string;
}

const isKnownAction = (action: string): action is keyof typeof detailStrings.actions =>
  action in detailStrings.actions;

export function activityOf(order: Pick<OrderDetail, 'notes' | 'history'>): Activity[] {
  const notes = order.notes.map(({ createdAt, text, author }) => ({
    createdAt,
    text,
    by: author,
    title: detailStrings.note,
  }));
  // A note is listed once, with its words, not again as "Note added".
  const changes = order.history
    .filter((entry) => entry.action !== 'order.note')
    .map(({ createdAt, actorName, action }) => ({
      createdAt,
      by: actorName,
      title: isKnownAction(action) ? detailStrings.actions[action] : action,
    }));
  return [...notes, ...changes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function contactLinks({ phone, email }: { phone: string; email: string }) {
  const digits = phone.replace(/\D/g, '');
  return {
    whatsapp: `https://wa.me/${digits}`,
    call: `tel:+${digits}`,
    email: `mailto:${email}`,
  };
}

const isPersonWord = (word: string): word is keyof typeof detailStrings.people =>
  word in detailStrings.people;

/** "2 adults" for the quote's pax lines; any other label is a name and is left alone. */
export function priceLineLabel(quantity: number, label: string): string {
  const word = label.toLowerCase();
  if (!isPersonWord(word)) return `${quantity} ${label}`;
  return `${quantity} ${detailStrings.people[word][quantity === 1 ? 0 : 1]}`;
}
