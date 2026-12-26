import { expect, test } from '@playwright/test';
import { gotoLocale } from './helpers';

/**
 * The settings screen against the real API (BACKEND_PLAN B45b). Needs it running with
 * `MONGO_MEMORY=true`, whose seeded admin is the development default, and `E2E_API=1`.
 * The settings are one shared document, so this runs at one width only. It never pauses
 * bookings, and saves nothing the website shows: other specs run at the same time (the pause and
 * the shown values have their own tests).
 */
const ADMIN = { email: 'admin@safeadventures.test', password: 'SafeAdmin!2026' };

test.describe('@api settings on the real API', () => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  test.skip(({ viewport }) => viewport?.width !== 1440, 'one shared document: one width');

  test('a business value is saved, kept by the earlier form, and listed in the history', async ({
    page,
  }) => {
    const api = page.context().request;
    await page
      .context()
      .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
    expect((await api.post('/v1/auth/login', { data: ADMIN })).ok()).toBe(true);
    const name = `Test Company ${Date.now().toString(36)}`;
    await gotoLocale(page, '/admin/settings');

    const legalName = page.getByLabel('Legal name');
    await legalName.fill(name);
    const bar = page.getByRole('region', { name: 'Unsaved changes' });
    await bar.getByRole('button', { name: 'Save' }).click();
    await expect(bar).toHaveCount(0);

    await gotoLocale(page, '/admin/settings/website');
    await page.getByRole('button', { name: 'Save site settings' }).first().click();
    await expect(page.getByText('Site settings saved.')).toBeVisible();

    await gotoLocale(page, '/admin/settings');
    await expect(legalName).toHaveValue(name);
    await expect(page.getByRole('list', { name: /changes/i })).toBeVisible();
    const shown = await (await api.get('/v1/site/settings')).json();
    expect(shown.business.legalName).toBe(name);
  });
});
