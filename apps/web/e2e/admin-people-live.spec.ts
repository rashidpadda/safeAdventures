import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { gotoLocale } from './helpers';
import { ADMIN } from './live-tour';

/**
 * Customers and partners against the real API (BACKEND_PLAN B62). Needs it running with
 * `MONGO_MEMORY=true` and `E2E_API=1`.
 */
const stamp = () => `${Date.now().toString(36)}${test.info().parallelIndex}`;

async function signIn(page: Page) {
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  expect((await page.context().request.post('/v1/auth/login', { data: ADMIN })).ok()).toBe(true);
}

test.describe('@api customers and partners on the real API', () => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 1280, 'the table');

  test('a new account is found, opened and exported', async ({ page }) => {
    const name = `Test Person ${stamp()}`;
    const email = `person-${stamp()}@example.com`;
    const joined = await page.context().request.post('/v1/auth/register', {
      data: { name, email, password: 'Sturdy!Pass2027' },
    });
    expect(joined.status(), await joined.text()).toBe(201);
    await page.context().clearCookies();
    await signIn(page);
    await gotoLocale(page, '/admin/customers');

    await page.getByRole('searchbox').fill(email);
    const row = page.getByRole('table', { name: 'Customers' }).locator('tbody tr');
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(name);
    // The search is never part of the address.
    expect(page.url()).not.toContain('example.com');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export|CSV/ }).click();
    expect(readFileSync(await (await download).path(), 'utf8')).toContain(`"${name}","${email}"`);

    await row.getByRole('link', { name }).click();
    await expect(page).toHaveURL(/\/admin\/customers\/[a-f0-9]{64}$/);
    await expect(page.getByText(email)).toBeVisible();
  });

  test('an application from the website is approved and stays approved', async ({ page }) => {
    const company = `Test Travel ${stamp()}`;
    const applied = await page.context().request.post('/v1/partners/apply', {
      data: {
        companyName: company,
        licenceNo: 'TEST-LIC-1',
        email: 'partner@example.com',
        phone: '+971500000002',
        message: 'We would like to offer your safaris to our guests.',
      },
    });
    expect(applied.ok(), await applied.text()).toBe(true);
    await signIn(page);
    await gotoLocale(page, '/admin/partners');

    const card = page.getByRole('listitem').filter({ hasText: company });
    await card.getByRole('button', { name: `Approve ${company}` }).click();
    const dialog = page.getByRole('dialog', { name: `Approve ${company}?` });
    await dialog.getByRole('textbox', { name: 'Note' }).fill('Known agency');
    await dialog.getByRole('button', { name: 'Approve' }).click();

    await expect(card).toContainText('Approved');
    await expect(card).toContainText('Known agency');
    await page.reload();
    await expect(card).toContainText('Approved');
    await expect(card.getByRole('button')).toHaveCount(0);
  });
});
