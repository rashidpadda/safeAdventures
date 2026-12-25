import { readFile } from 'node:fs/promises';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { gotoLocale } from './helpers';

/**
 * The bookings screens against the real API (BACKEND_PLAN B29). Needs it running with
 * `MONGO_MEMORY=true`, whose seeded admin is the development default, and `E2E_API=1`.
 */
const ADMIN = { email: 'admin@safeadventures.test', password: 'SafeAdmin!2026' };

const consent = (context: BrowserContext) =>
  context.addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);

/** A paid booking made through the real checkout, by a guest who is then forgotten. */
async function bookAsGuest(page: Page) {
  const api = page.context().request;
  const tour = await (await api.get('/v1/catalog/products/classic-evening-safari')).json();
  const added = await api.post('/v1/cart/items', {
    data: {
      productId: tour.id,
      variantId: tour.variants[0].id,
      date: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
      slot: tour.variants[0].slots[0],
      pax: { adult: 1, child: 0, infant: 0 },
      addons: [],
    },
  });
  expect(added.ok()).toBe(true);
  const started = await api.post('/v1/checkout/start', {
    data: {
      contact: { name: 'Test Guest', email: 'guest@example.test', phone: '+971500000000' },
      lead: { firstName: 'Test', lastName: 'Guest' },
      otherTravellers: [],
    },
  });
  const { orderId, reference, payment } = await started.json();
  await api.post('/v1/payments/dev/confirm', { data: { paymentId: payment.id } });
  await page.context().clearCookies();
  await consent(page.context());
  return { orderId: String(orderId), reference: String(reference) };
}

async function logIn(page: Page) {
  await page.locator('input[name=email]').fill(ADMIN.email);
  await page.locator('input[name=password]').fill(ADMIN.password);
  await page.locator('main form button[type=submit]').click();
  await expect(page).toHaveURL(/\/en\/admin/);
}

test.describe('@api bookings on the real API', () => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 390, 'admin screens start at 390');

  test('a save after the session ended keeps the draft and works after signing in', async ({
    page,
  }) => {
    const booking = await bookAsGuest(page);
    await gotoLocale(page, '/login?next=%2Fadmin');
    await logIn(page);
    await gotoLocale(page, `/admin/bookings/${booking.orderId}`);
    await page.getByRole('button', { name: 'Edit pickup' }).click();
    const dialog = page.getByRole('dialog', { name: 'Pickup and requests' });
    const pickup = dialog.getByLabel('Pickup hotel or address');
    await pickup.fill('Marina Gate 2');

    await page.context().clearCookies();
    await consent(page.context());
    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(dialog.getByRole('alert')).toContainText('Your session ended.');
    await expect(pickup).toHaveValue('Marina Gate 2');
    const opened = page.context().waitForEvent('page');
    await dialog.getByRole('link', { name: 'Open the sign-in page' }).click();
    const signIn = await opened;
    await logIn(signIn);
    await signIn.close();
    await expect(pickup).toHaveValue('Marina Gate 2');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toHaveCount(0);
    await page.reload();
    await expect(page.getByText('Marina Gate 2').first()).toBeVisible();

    // A read, unlike a save, has nothing to lose: it goes to sign-in.
    await page.context().clearCookies();
    await consent(page.context());
    await page.reload();
    await expect(page).toHaveURL(/\/en\/login\?next=/);
  });

  test('the list finds a booking by reference, and the export holds it', async ({ page }) => {
    const booking = await bookAsGuest(page);
    await gotoLocale(page, '/login?next=%2Fadmin');
    await logIn(page);
    await gotoLocale(page, '/admin/bookings');
    await page.getByRole('searchbox').fill(booking.reference);
    await expect(page).toHaveURL(new RegExp(`q=${booking.reference}`));
    await expect(page.getByText(booking.reference).first()).toBeVisible();
    await expect(page.getByText(/sample data/i)).toHaveCount(0);

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export' }).click();
    const csv = await readFile(await (await download).path(), 'utf8');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain(booking.reference);
  });

  test('a partial refund is made, recorded and shown', async ({ page }) => {
    const booking = await bookAsGuest(page);
    await gotoLocale(page, '/login?next=%2Fadmin');
    await logIn(page);
    await gotoLocale(page, `/admin/bookings/${booking.orderId}`);
    await page.getByRole('button', { name: 'Cancel booking and refund' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: /Part of it/ }).check();
    await dialog.getByLabel('Amount to refund, AED').fill('10');
    await dialog.getByLabel('Reason').fill('Sandstorm');
    await dialog.getByRole('button', { name: 'Yes, cancel booking' }).click();

    await expect(page.getByRole('status').filter({ hasText: 'Cancelled.' })).toContainText(
      'AED 10.00',
    );
    await page.reload();
    await expect(page.getByText('Sandstorm').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Cancel booking/ })).toHaveCount(0);
    const stored = await (
      await page.context().request.get(`/v1/admin/orders/${booking.orderId}`)
    ).json();
    expect(stored).toMatchObject({ status: 'refunded', refundedMinor: 1000 });
  });
});
