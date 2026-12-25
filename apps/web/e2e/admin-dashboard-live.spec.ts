import { expect, test, type Page } from '@playwright/test';
import { formatMoney, gulfDate } from '@safeadventures/shared';
import { assertNoOverflow, gotoLocale } from './helpers';

/**
 * The dashboard against the real API (BACKEND_PLAN B33). Needs it running with `MONGO_MEMORY=true`,
 * whose seeded admin is the development default, and `E2E_API=1`.
 */
const ADMIN = { email: 'admin@safeadventures.test', password: 'SafeAdmin!2026' };
const TOUR = '/v1/catalog/products/classic-evening-safari';

const consent = (page: Page) =>
  page.context().addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);

/** Books and pays as a guest for `date`; null when no departure of that day is still open. */
async function bookAsGuest(page: Page, date: string, name: string) {
  const api = page.context().request;
  const tour = await (await api.get(TOUR)).json();
  let isAdded = false;
  for (const variant of tour.variants) {
    for (const slot of [...variant.slots].reverse()) {
      const pax = { adult: 1, child: 0, infant: 0 };
      const item = { productId: tour.id, variantId: variant.id, date, slot, pax, addons: [] };
      if (!isAdded) isAdded = (await api.post('/v1/cart/items', { data: item })).ok();
    }
  }
  if (!isAdded) return null;
  const [firstName, lastName] = name.split(' ');
  const started = await api.post('/v1/checkout/start', {
    data: {
      contact: { name, email: 'dashboard@example.test', phone: '+971500000000' },
      lead: { firstName, lastName },
      otherTravellers: [],
    },
  });
  expect(started.ok()).toBe(true);
  const { payment, totals } = await started.json();
  await api.post('/v1/payments/dev/confirm', { data: { paymentId: payment.id } });
  await page.context().clearCookies();
  await consent(page);
  return { totalMinor: Number(totals.totalMinor) };
}

/** Signs in and lands on the dashboard; returns what the API told the page. */
async function openDashboard(page: Page) {
  await gotoLocale(page, '/login?next=%2Fadmin');
  await page.locator('input[name=email]').fill(ADMIN.email);
  await page.locator('input[name=password]').fill(ADMIN.password);
  const answer = page.waitForResponse((reply) => reply.url().includes('/v1/admin/dashboard?'));
  await page.locator('main form button[type=submit]').click();
  await expect(page).toHaveURL(/\/en\/admin$/);
  return (await answer).json();
}

test.describe('@api the dashboard on the real API', () => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');

  test('shows the money and the booking a guest just made', async ({ page }) => {
    await consent(page);
    const nextWeek = gulfDate(new Date(Date.now() + 7 * 86_400_000));
    const booking = await bookAsGuest(page, nextWeek, 'Test Guest');
    expect(booking).not.toBeNull();

    const day = await openDashboard(page);

    // Other tests book at the same time, so the day holds at least this booking.
    expect(day.newBookings).toBeGreaterThanOrEqual(1);
    expect(day.revenueMinor).toBeGreaterThanOrEqual(booking?.totalMinor ?? Infinity);
    await expect(page.getByText(formatMoney(day.revenueMinor, 'AED', 'en')).first()).toBeVisible();
    await expect(page.getByText(/sample data|SA-TEST/i)).toHaveCount(0);
    await assertNoOverflow(page, '/admin');
  });

  test('opens the guest list of a departure today and names who travels', async ({ page }) => {
    await consent(page);
    const booking = await bookAsGuest(page, gulfDate(new Date()), 'Today Traveller');
    test.skip(booking === null, 'No departure of today is still open for booking at this hour');

    await openDashboard(page);
    await page.getByRole('button', { name: 'Guest list' }).click();

    await expect(page.getByRole('dialog').getByText('Today Traveller').first()).toBeVisible();
  });
});
