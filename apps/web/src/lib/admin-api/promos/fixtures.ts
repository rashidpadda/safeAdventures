/** Made-up codes and what they have brought in. */
import type { Promo, PromoStats } from '@safeadventures/shared';

const promo = (number: number, code: string, extra: Partial<Promo>): Promo => ({
  id: `64b0000000000000000007${String(number).padStart(2, '0')}`,
  code,
  discount: { type: 'percent', percent: 10 },
  minSpendMinor: 0,
  usageLimit: 500,
  perGuestLimit: 1,
  isFirstBookingOnly: false,
  minPax: 1,
  productSlugs: [],
  usedCount: 0,
  isActive: true,
  updatedAt: '2027-01-02T09:00:00.000Z',
  ...extra,
});

export const createPromoFixtures = (): Promo[] => [
  promo(1, 'TESTFIRST', {
    discount: { type: 'fixed', amountMinor: 5000 },
    isFirstBookingOnly: true,
    usedCount: 41,
  }),
  promo(2, 'TESTWINTER', { usedCount: 13, validTo: '2027-01-31' }),
  promo(3, 'TESTGROUP', {
    discount: { type: 'fixed', amountMinor: 8000 },
    minPax: 4,
    perGuestLimit: null,
    usedCount: 5,
  }),
  promo(4, 'TESTSOON', { validFrom: '2099-02-17', validTo: '2099-03-18' }),
  promo(5, 'TESTPAST', { usedCount: 26, validTo: '2020-12-03' }),
];

const figures = [
  { code: 'TESTFIRST', redemptions: 21, discountMinor: 105000, revenueMinor: 802000 },
  { code: 'TESTWINTER', redemptions: 9, discountMinor: 31000, revenueMinor: 279000 },
  { code: 'TESTGROUP', redemptions: 3, discountMinor: 24000, revenueMinor: 214000 },
];

const sum = (key: 'redemptions' | 'discountMinor' | 'revenueMinor') =>
  figures.reduce((total, entry) => total + entry[key], 0);

export const createStatsFixture = (): PromoStats => ({
  codes: structuredClone(figures),
  totals: {
    bookings: 150,
    bookingsWithCode: sum('redemptions'),
    discountMinor: sum('discountMinor'),
    revenueMinor: sum('revenueMinor'),
  },
});
