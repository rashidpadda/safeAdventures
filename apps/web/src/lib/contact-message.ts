/**
 * The contact form's extra fields do not exist in `POST /v1/contact` (kind, name, email, phone,
 * message 10 to 2000 characters), so topic, safari date and the WhatsApp-reply flag are folded into
 * the message body as short labelled lines. Labels are English on purpose: the desk reads them.
 * Pure, so it is unit tested.
 */

export const TOPICS = ['booking', 'change', 'group', 'other'] as const;
export type Topic = (typeof TOPICS)[number];

/** What the desk sees for each topic, independent of the visitor's language. */
export const TOPIC_LABELS: Record<Topic, string> = {
  booking: 'New booking',
  change: 'Change or cancel',
  group: 'Group or company trip',
  other: 'Something else',
};

export const MESSAGE_MAX = 2000;
export const MESSAGE_MIN = 10;

export interface ContactValues {
  topic: Topic;
  name: string;
  email: string;
  phone: string;
  /** "YYYY-MM-DD" or empty */
  safariDate: string;
  message: string;
  replyOnWhatsApp: boolean;
}

/** Labelled lines that follow the visitor's own text. */
export function foldedLines(
  values: Pick<ContactValues, 'topic' | 'safariDate' | 'replyOnWhatsApp'>,
): string[] {
  const lines = [`Topic: ${TOPIC_LABELS[values.topic]}`];
  if (/^\d{4}-\d{2}-\d{2}$/.test(values.safariDate))
    lines.push(`Safari date: ${values.safariDate}`);
  if (values.replyOnWhatsApp) lines.push('Reply on WhatsApp: yes');
  return lines;
}

/**
 * The message body sent to the API: the visitor's text, a blank line, then the labelled lines.
 * The visitor's text is shortened if needed so the whole body stays within MESSAGE_MAX; the
 * labelled lines are never cut.
 */
export function buildContactMessage(values: ContactValues): string {
  const tail = `\n\n${foldedLines(values).join('\n')}`;
  const text = values.message.trim().slice(0, Math.max(0, MESSAGE_MAX - tail.length));
  return `${text}${tail}`;
}

export type ContactField = 'name' | 'email' | 'message';
export type ContactErrorCode = 'required' | 'email' | 'short' | 'long';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Field errors in page order, mirroring the API (name 2+, email, message 10 to 2000 with the labelled lines). */
export function validateContact(
  values: ContactValues,
): { field: ContactField; code: ContactErrorCode }[] {
  const errors: { field: ContactField; code: ContactErrorCode }[] = [];
  const name = values.name.trim();
  const message = values.message.trim();
  if (!name) errors.push({ field: 'name', code: 'required' });
  else if (name.length < 2) errors.push({ field: 'name', code: 'short' });
  if (!values.email.trim()) errors.push({ field: 'email', code: 'required' });
  else if (!EMAIL.test(values.email.trim())) errors.push({ field: 'email', code: 'email' });
  if (!message) errors.push({ field: 'message', code: 'required' });
  else if (message.length < MESSAGE_MIN) errors.push({ field: 'message', code: 'short' });
  else if (buildContactMessage(values).length > MESSAGE_MAX || message.length > MESSAGE_MAX - 120)
    errors.push({ field: 'message', code: 'long' });
  return errors;
}
