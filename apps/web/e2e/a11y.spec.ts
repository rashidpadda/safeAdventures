import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { cartPayload } from './mock-cart';
import { gotoLocale, type Locale } from './helpers';

/**
 * axe on every Phase 1 route, both languages, at the two reference widths (the project's own
 * viewport is overridden per test). Serious and critical violations must be zero. Routes that need
 * data get the same mocked API responses the layout specs use.
 */
const locales: Locale[] = ['en', 'ar'];
const widths = [
  { name: '390', width: 390, height: 844 },
  { name: '1440', width: 1440, height: 900 },
];

/** Accepted exceptions: axe rule id, the reason, and where it comes from. None at the moment. */
const ACCEPTED: Record<string, string> = {};

const future = new Date(Date.now() + 4 * 3_600_000 + 20 * 86_400_000).toISOString().slice(0, 10);
const trip = {
  id: 'i1',
  title: { en: 'Evening Safari', ar: 'سفاري المساء' },
  date: future,
  slot: '14:30',
  pax: { adult: 2, child: 0, infant: 0 },
  imageKey: 'dune-bashing',
  productSlug: 'classic-evening-safari',
  categorySlug: 'desert-safaris',
  lineTotalMinor: 25800,
  cancellation: { kind: 'free_until_hours', hours: 24 },
};
const order = {
  id: 'o1',
  status: 'confirmed',
  reference: 'SA-48217',
  email: 'sophie@example.com',
  paymentMode: 'online',
  contact: { name: 'Sophie Martin', email: 'sophie@example.com', phone: '+447700900418' },
  pickup: 'JW Marriott Marquis, Business Bay',
  items: [trip],
  totals: { subtotalMinor: 25800, discountMinor: 0, taxMinor: 1229, totalMinor: 25800 },
  vouchers: [{ code: 'V1', qrData: 'SAV|SA-48217|V1' }],
};

async function mocks(page: Page) {
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  await page.route('**/v1/cart', (route) => route.fulfill({ json: cartPayload(null) }));
  await page.route('**/v1/checkout/options', (route) =>
    route.fulfill({ json: { provider: 'stripe' } }),
  );
  await page.route('**/v1/orders/lookup**', (route) => route.fulfill({ json: order }));
  await page.route('**/v1/me', (route) =>
    route.fulfill({
      json: {
        id: 'u1',
        email: 'sophie@example.com',
        name: 'Sophie Martin',
        phone: '',
        savedTravellers: [],
        wishlist: [],
      },
    }),
  );
  await page.route('**/v1/me/orders', (route) => route.fulfill({ json: [order] }));
}

const routes: { path: string; ready: string }[] = [
  { path: '/', ready: 'main h1' },
  { path: '/desert-safaris', ready: 'main h1' },
  { path: '/desert-safaris/classic-evening-safari', ready: 'main h1' },
  { path: '/cart', ready: 'main h1' },
  { path: '/checkout', ready: '#checkout-name' },
  { path: '/orders/SA-48217?email=sophie@example.com', ready: 'main h1' },
  { path: '/find-booking', ready: 'main h1' },
  { path: '/contact', ready: 'main h1' },
  { path: '/why-us/safety', ready: 'main h1' },
  { path: '/why-us/culture', ready: 'main h1' },
  { path: '/legal/terms', ready: 'main h1' },
  { path: '/login', ready: 'main h1' },
  { path: '/register', ready: 'main h1' },
  { path: '/forgot', ready: 'main h1' },
  { path: '/reset?token=abc', ready: 'main h1' },
  { path: '/account', ready: 'main h1' },
  { path: '/wishlist', ready: 'main h1' },
  { path: '/trade', ready: 'main h1' },
  { path: '/blog', ready: 'main h1' },
  { path: '/no-such-page', ready: 'h1' },
];

for (const locale of locales) {
  for (const { name, width, height } of widths) {
    for (const route of routes) {
      test(`axe ${locale} ${name}: ${route.path}`, async ({ page }, testInfo) => {
        // The test sets its own viewport, so running it once (on the desktop project) is enough.
        test.skip(testInfo.project.name !== 'desktop-1440', 'viewport is set by the test');
        await page.setViewportSize({ width, height });
        await mocks(page);
        // /login sends a signed-in visitor on, so it is checked as a guest.
        if (route.path === '/login')
          await page.route('**/v1/me', (r) => r.fulfill({ status: 401, json: {} }));
        await gotoLocale(page, route.path, locale);
        await page.waitForSelector(route.ready);
        // Let entrance animations finish so colours are measured on settled pages.
        await page.waitForTimeout(700);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        const blocking = results.violations.filter(
          (v) => ['serious', 'critical'].includes(v.impact ?? '') && !(v.id in ACCEPTED),
        );
        expect(
          blocking.map((v) => ({
            id: v.id,
            impact: v.impact,
            nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')),
          })),
        ).toEqual([]);
      });
    }
  }
}
