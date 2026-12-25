/**
 * TODO(owner): every value here is an UNCONFIRMED claim from the design boards (review rating,
 * review count, guest numbers, years in business, review quotes and the names on them).
 * Nothing in this file is a fact. Components render these values with `data-placeholder` so they
 * can be listed and replaced. Replace the bracket tokens with real, provable figures (or remove
 * the element) before launch; the wording of the surrounding sentence stays the same.
 */
export const HOME_PLACEHOLDERS = {
  rating: '[RATING]',
  reviewCount: '[REVIEW COUNT]',
  guests: '[GUESTS]',
  years: '[YEARS]',
} as const;

export type ReviewSource = 'Google' | 'Tripadvisor';

/** Sample review cards. Clearly marked as samples on screen. Replace with real reviews. */
export const SAMPLE_REVIEWS: {
  id: string;
  name: string;
  trip: string;
  source: ReviewSource;
  quote: { en: string; ar: string };
}[] = [
  {
    id: 'sample-1',
    name: '[GUEST NAME]',
    trip: '[TRIP]',
    source: 'Google',
    quote: {
      en: '[REVIEW QUOTE] The driver arrived on time and the dune drive felt exciting and safe.',
      ar: '[REVIEW QUOTE] وصل السائق في الموعد، وكانت القيادة على الكثبان ممتعة وآمنة.',
    },
  },
  {
    id: 'sample-2',
    name: '[GUEST NAME]',
    trip: '[TRIP]',
    source: 'Tripadvisor',
    quote: {
      en: '[REVIEW QUOTE] Clear communication from booking to hotel drop-off, and the camp was lovely.',
      ar: '[REVIEW QUOTE] تواصل واضح من الحجز حتى العودة إلى الفندق، والمخيم كان رائعًا.',
    },
  },
  {
    id: 'sample-3',
    name: '[GUEST NAME]',
    trip: '[TRIP]',
    source: 'Google',
    quote: {
      en: '[REVIEW QUOTE] Our family felt looked after the whole evening.',
      ar: '[REVIEW QUOTE] شعرت عائلتنا بالاهتمام طوال الأمسية.',
    },
  },
];
