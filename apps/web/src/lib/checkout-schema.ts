/**
 * Client-side checks for the checkout form, mirroring the API's CheckoutDto (name 1+, email, phone
 * 6 to 20 characters, traveller names 1 to 80, pickup up to 200, requests up to 500). Pure, so it is
 * unit tested. The server stays the authority; this only decides what to show before sending.
 */

export type FieldKey =
  'name' | 'email' | 'phone' | 'leadFirst' | 'leadLast' | 'pickup' | 'requests' | 'terms';

export type ErrorCode = 'required' | 'email' | 'phone' | 'tooLong' | 'terms';

export interface CheckoutValues {
  name: string;
  email: string;
  /** Country dial code without "+", for example "971". */
  dial: string;
  /** The number as typed, without the country code. */
  national: string;
  leadFirst: string;
  leadLast: string;
  pickup: string;
  requests: string;
  terms: boolean;
  others: { first: string; last: string }[];
}

export interface CheckoutPayload {
  contact: { name: string; email: string; phone: string };
  lead: { firstName: string; lastName: string };
  otherTravellers: { firstName: string; lastName: string }[];
  pickup?: string;
  requests?: string;
}

export interface FieldError {
  field: FieldKey;
  code: ErrorCode;
}

/** E.164 text: "+", the dial code and the national digits without a leading trunk zero. */
export function toE164(dial: string, national: string): string {
  const code = dial.replace(/\D/g, '');
  const digits = national.replace(/\D/g, '').replace(/^0+/, '');
  return code && digits ? `+${code}${digits}` : '';
}

/** First word and the rest of a full name, to default the lead traveller. */
export function leadFromName(fullName: string): { first: string; last: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return { first: parts[0] ?? '', last: parts.slice(1).join(' ') };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Validates in page order, so the first error is the first field to focus. An empty lead traveller
 * defaults from the contact name before checking. Returns the payload only when there are no errors.
 */
export function validateCheckout(values: CheckoutValues): {
  errors: FieldError[];
  payload: CheckoutPayload | null;
} {
  const errors: FieldError[] = [];
  const name = values.name.trim();
  const email = values.email.trim();
  const phone = toE164(values.dial, values.national);
  const fromName = leadFromName(name);
  const leadFirst = values.leadFirst.trim() || fromName.first;
  const leadLast = values.leadLast.trim() || fromName.last;
  const pickup = values.pickup.trim();
  const requests = values.requests.trim();

  if (!name) errors.push({ field: 'name', code: 'required' });
  if (!email) errors.push({ field: 'email', code: 'required' });
  else if (!EMAIL.test(email)) errors.push({ field: 'email', code: 'email' });
  if (!values.national.trim()) errors.push({ field: 'phone', code: 'required' });
  else if (phone.length < 6 || phone.length > 20 || values.national.replace(/\D/g, '').length < 4)
    errors.push({ field: 'phone', code: 'phone' });
  if (!leadFirst) errors.push({ field: 'leadFirst', code: 'required' });
  else if (leadFirst.length > 80) errors.push({ field: 'leadFirst', code: 'tooLong' });
  if (!leadLast) errors.push({ field: 'leadLast', code: 'required' });
  else if (leadLast.length > 80) errors.push({ field: 'leadLast', code: 'tooLong' });
  if (pickup.length > 200) errors.push({ field: 'pickup', code: 'tooLong' });
  if (requests.length > 500) errors.push({ field: 'requests', code: 'tooLong' });
  if (!values.terms) errors.push({ field: 'terms', code: 'terms' });

  if (errors.length) return { errors, payload: null };
  return {
    errors,
    payload: {
      contact: { name, email, phone },
      lead: { firstName: leadFirst, lastName: leadLast },
      // A traveller counts only with both names, as before.
      otherTravellers: values.others
        .map((row) => ({ firstName: row.first.trim(), lastName: row.last.trim() }))
        .filter((row) => row.firstName && row.lastName),
      ...(pickup ? { pickup } : {}),
      ...(requests ? { requests } : {}),
    },
  };
}
