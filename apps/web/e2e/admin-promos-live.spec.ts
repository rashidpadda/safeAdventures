import { expect, test, type Page } from '@playwright/test';
import { gotoLocale } from './helpers';
import { ADMIN, makeTour, SLOT } from './live-tour';

/**
 * Promo codes against the real API (BACKEND_PLAN B54). Needs it running with `MONGO_MEMORY=true`
 * and `E2E_API=1`. A code made on the screen is used by a guest, then paused.
 */
const signIn = async (page: Page) =>
  expect((await page.context().request.post('/v1/auth/login', { data: ADMIN })).ok()).toBe(true);

const rowOf = (page: Page, code: string) =>
  page.getByRole('table', { name: 'Codes' }).locator('tbody tr').filter({ hasText: code });

async function addCode(page: Page, code: string) {
  await gotoLocale(page, '/admin/promos');
  await page.getByRole('button', { name: 'New code' }).click();
  await page.getByRole('textbox', { name: 'Code', exact: true }).fill(code);
  await page.getByRole('combobox', { name: 'Type' }).selectOption('percent');
  await page.getByRole('textbox', { name: 'Amount (AED) or percent' }).fill('100');
  await page.getByRole('textbox', { name: 'Total uses' }).fill('5');
  await page.getByRole('button', { name: 'Save code' }).click();
  await expect(rowOf(page, code)).toContainText('0 of 5');
}

/** As a new guest: one seat of the tour in the cart. */
async function fillCart(page: Page, tour: { id: string; variantId: string }) {
  await page.context().clearCookies({ name: /^sa_(access|refresh|guest)/ });
  const date = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  const added = await page.context().request.post('/v1/cart/items', {
    data: {
      productId: tour.id,
      variantId: tour.variantId,
      date,
      slot: SLOT,
      pax: { adult: 1, child: 0, infant: 0 },
      addons: [],
    },
  });
  expect(added.status(), await added.text()).toBe(201);
}

async function applyCode(page: Page, code: string) {
  await gotoLocale(page, '/cart');
  await page.getByRole('textbox', { name: 'Promo code' }).fill(code);
  await page.getByRole('button', { name: 'Apply' }).click();
}

test.describe('@api promo codes on the real API', () => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 1280, 'the table and side panel');

  test('a free code books with no card, is counted, and stops when paused', async ({ page }) => {
    await page
      .context()
      .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
    const code = `FREE-${Date.now().toString(36).toUpperCase()}`;
    const tour = await makeTour(page, 'promos');
    await addCode(page, code);

    await fillCart(page, tour);
    await applyCode(page, code);
    await gotoLocale(page, '/checkout');
    await expect(page.getByText('Nothing to pay').first()).toBeVisible();
    await page.locator('#checkout-name').fill('Sophie Martin');
    await page.locator('#checkout-email').fill('promo-guest@example.com');
    await page.locator('#checkout-phone').fill('050 123 4567');
    await page.locator('#checkout-terms').check();
    await page.locator('form button[type=submit]:visible').first().click();
    await expect(page).toHaveURL(/\/orders\/SA-/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('You are booked');
    await expect(page.locator('main')).toContainText('There is nothing to pay');

    await signIn(page);
    await gotoLocale(page, '/admin/promos');
    await expect(rowOf(page, code)).toContainText('1 of 5');
    await page.getByRole('button', { name: `Pause ${code}` }).click();
    await expect(rowOf(page, code)).toContainText('Paused');

    await fillCart(page, tour);
    await applyCode(page, code);
    await expect(page.getByRole('alert').filter({ hasText: /code/i })).toBeVisible();
  });
});
