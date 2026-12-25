/**
 * The trade application form asks for more than `POST /v1/partners/apply` takes (companyName,
 * licenceNo, email, phone, message). Business type, city and country, DTCM or IATA number, the
 * contact's name and the monthly-guests band are folded into `message` as short labelled lines.
 * Labels are English on purpose: the trade desk reads them. Pure, so it is unit tested.
 */

export const BUSINESS_TYPES = ['hotel', 'agent', 'operator', 'company'] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

export const BUSINESS_LABELS: Record<BusinessType, string> = {
  hotel: 'Hotel',
  agent: 'Travel agent',
  operator: 'Tour operator',
  company: 'Company or events',
};

export const GUEST_BANDS = ['upto20', '20to100', 'over100'] as const;
export type GuestBand = (typeof GUEST_BANDS)[number];

export const GUEST_BAND_LABELS: Record<GuestBand, string> = {
  upto20: 'Up to 20',
  '20to100': '20 to 100',
  over100: 'More than 100',
};

/** The API has no maximum, but a message this long is never a real application. */
export const MESSAGE_MAX = 2000;

export interface TradeValues {
  businessType: BusinessType | '';
  company: string;
  cityCountry: string;
  licence: string;
  /** Optional: helps approval. */
  dtcmIata: string;
  contactName: string;
  email: string;
  phone: string;
  guestsBand: GuestBand | '';
  /** "Anything we should know?" */
  notes: string;
  /** The privacy / contact consent checkbox. */
  agreed: boolean;
}

const clean = (value: string) => value.replace(/\s+/g, ' ').trim();

/** Labelled lines that follow the applicant's own notes. Empty optional fields leave no line. */
export function foldedLines(values: TradeValues): string[] {
  const lines: string[] = [];
  if (values.businessType) lines.push(`Business type: ${BUSINESS_LABELS[values.businessType]}`);
  if (clean(values.cityCountry)) lines.push(`City and country: ${clean(values.cityCountry)}`);
  if (clean(values.dtcmIata)) lines.push(`DTCM or IATA number: ${clean(values.dtcmIata)}`);
  if (clean(values.contactName)) lines.push(`Contact name: ${clean(values.contactName)}`);
  if (values.guestsBand) lines.push(`Monthly guests: ${GUEST_BAND_LABELS[values.guestsBand]}`);
  return lines;
}

/**
 * The message body sent to the API: the notes, a blank line, then the labelled lines. The notes
 * are shortened if needed so the body stays within `MESSAGE_MAX`; the lines are never cut.
 */
export function buildTradeMessage(values: TradeValues): string {
  const lines = foldedLines(values).join('\n');
  const notes = values.notes.trim();
  if (!notes) return lines;
  const tail = `\n\n${lines}`;
  return `${notes.slice(0, Math.max(0, MESSAGE_MAX - tail.length))}${tail}`;
}

export type TradeField =
  | 'businessType'
  | 'company'
  | 'cityCountry'
  | 'licence'
  | 'contactName'
  | 'email'
  | 'phone'
  | 'agreed';
export type TradeErrorCode = 'required' | 'short' | 'email';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Field errors in page order, mirroring the API (company 2+, licence 3+, email, phone 6+). */
export function validateTrade(values: TradeValues): { field: TradeField; code: TradeErrorCode }[] {
  const errors: { field: TradeField; code: TradeErrorCode }[] = [];
  const need = (field: TradeField, text: string, min: number) => {
    const length = clean(text).length;
    if (length === 0) errors.push({ field, code: 'required' });
    else if (length < min) errors.push({ field, code: 'short' });
  };
  if (!values.businessType) errors.push({ field: 'businessType', code: 'required' });
  need('company', values.company, 2);
  need('cityCountry', values.cityCountry, 2);
  need('licence', values.licence, 3);
  need('contactName', values.contactName, 2);
  if (!values.email.trim()) errors.push({ field: 'email', code: 'required' });
  else if (!EMAIL.test(values.email.trim())) errors.push({ field: 'email', code: 'email' });
  need('phone', values.phone, 6);
  if (!values.agreed) errors.push({ field: 'agreed', code: 'required' });
  return errors;
}
