import { expect, test, type Page } from '@playwright/test';
import { gotoLocale } from './helpers';

/**
 * The team screen against the real API (BACKEND_PLAN B45). Needs it running with
 * `MONGO_MEMORY=true`, whose seeded admin is the development default, and `E2E_API=1`.
 */
const ADMIN = { email: 'admin@safeadventures.test', password: 'SafeAdmin!2026' };

const rows = (page: Page) =>
  page
    .getByRole('table', { name: 'Team' })
    .locator('tbody tr')
    .or(page.getByRole('list', { name: 'Team' }).getByRole('listitem'));

async function openTeam(page: Page) {
  expect((await page.context().request.post('/v1/auth/login', { data: ADMIN })).ok()).toBe(true);
  await gotoLocale(page, '/admin/team');
}

async function invite(page: Page, name: string, email: string) {
  await page.getByRole('button', { name: 'Invite someone' }).click();
  const dialog = page.getByRole('dialog', { name: 'Invite someone' });
  await dialog.getByRole('textbox', { name: 'Name' }).fill(name);
  await dialog.getByRole('textbox', { name: 'Email' }).fill(email);
  await dialog.getByRole('button', { name: 'Send invitation' }).click();
  return dialog;
}

test.describe('@api the team on the real API', () => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 390, 'admin screens start at 390');

  test.beforeEach(async ({ context }) => {
    await context.addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  });

  test('someone is invited once, given another role and switched off', async ({ page }) => {
    const tag = `${Date.now().toString(36)}-${test.info().parallelIndex}`;
    const name = `Test Member ${tag}`;
    const email = `member-${tag}@example.test`;
    await openTeam(page);
    const row = rows(page).filter({ hasText: name });

    await expect(await invite(page, name, email)).toHaveCount(0);
    await expect(row).toContainText('Invite sent');

    const again = await invite(page, name, email);
    await expect(again.getByRole('alert')).toContainText('already has an account');
    await again.getByRole('button', { name: 'Cancel' }).click();

    await page.getByRole('button', { name: `Change role of ${name}` }).click();
    const roles = page.getByRole('dialog', { name: `Change the role of ${name}` });
    await roles.getByRole('combobox', { name: 'Role' }).selectOption('finance');
    await roles.getByRole('button', { name: 'Save role' }).click();
    await expect(row).toContainText('Finance');

    await page.getByRole('button', { name: `Switch off ${name}` }).click();
    const confirm = page.getByRole('dialog', { name: `Switch off ${name}?` });
    await confirm.getByRole('button', { name: 'Switch off', exact: true }).click();
    await expect(row).toContainText('Off');
    await page.reload();
    await expect(row).toContainText('Off');
  });
});
