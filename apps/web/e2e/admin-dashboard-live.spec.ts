import { expect, test } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from './helpers';

/**
 * The dashboard against the real API (BACKEND_PLAN B33). Needs it running with `MONGO_MEMORY=true`,
 * whose seeded admin is the development default, and `E2E_API=1`.
 */
const ADMIN = { email: 'admin@safeadventures.test', password: 'SafeAdmin!2026' };

test.describe('@api the dashboard on the real API', () => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');

  test('shows the day’s figures and the tour report, with no sample data', async ({ page }) => {
    await page
      .context()
      .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
    await gotoLocale(page, '/login?next=%2Fadmin');
    await page.locator('input[name=email]').fill(ADMIN.email);
    await page.locator('input[name=password]').fill(ADMIN.password);
    await page.locator('main form button[type=submit]').click();

    await expect(page).toHaveURL(/\/en\/admin$/);
    await expect(page.getByText('Revenue today')).toBeVisible();
    await expect(page.getByText(/sample data|SA-TEST/i)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
    await assertNoOverflow(page, '/admin');
  });
});
