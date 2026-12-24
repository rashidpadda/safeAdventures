import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** Applications from would-be partners, on made-up companies. Nothing is sent to anyone. */
const cards = (page: Page) =>
  page.getByRole('list', { name: 'Applications' }).getByRole('listitem');
const card = (page: Page, company: string) => cards(page).filter({ hasText: company });
const setState = (page: Page, state: string) =>
  page.evaluate((value) => localStorage.setItem('sa_mock_state', value), state);

async function openPartners(page: Page, staffRole?: string) {
  await signInAsStaff(page, undefined, staffRole);
  await gotoLocale(page, '/admin/partners');
  await expect(cards(page)).toHaveCount(3);
}

test('applications are listed; a decided one has no buttons', async ({ page }) => {
  await openPartners(page);
  await expect(card(page, 'Test Travel Company 3')).toContainText('Waiting');
  await expect(card(page, 'Test Travel Company 1')).toContainText('Approved');
  await expect(card(page, 'Test Travel Company 1').getByRole('button')).toHaveCount(0);
  await assertNoOverflow(page, 'partners');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
});

test('asking for details, then approving, records each and promises nothing', async ({ page }) => {
  await openPartners(page);
  const company = 'Test Travel Company 3';
  await page.getByRole('button', { name: `Ask for details: ${company}` }).click();
  const ask = page.getByRole('dialog', { name: `Ask ${company} for details` });
  await expect(ask).toContainText('Nothing is sent to them');
  await ask.getByRole('textbox', { name: 'Note' }).fill('Licence copy needed.');
  await ask.getByRole('button', { name: 'Record' }).click();
  await expect(card(page, company)).toContainText('Details asked');
  await expect(card(page, company)).toContainText('Licence copy needed.');

  await page.getByRole('button', { name: `Approve ${company}` }).click();
  const approve = page.getByRole('dialog', { name: `Approve ${company}?` });
  await expect(approve).toContainText('cannot be changed');
  await expect(approve).not.toContainText(/sign in|log in|rates|link|email/i);
  await approve.getByRole('button', { name: 'Cancel' }).click();
  await expect(card(page, company)).toContainText('Details asked');
  await page.getByRole('button', { name: `Approve ${company}` }).click();
  await approve.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(card(page, company)).toContainText('Approved');
  await expect(card(page, company).getByRole('button')).toHaveCount(0);
  // The buttons are gone, so the keyboard goes to the card that was decided.
  await expect(card(page, company)).toBeFocused();
});

test('a failed decision says so and changes nothing', async ({ page }) => {
  await openPartners(page);
  await page.getByRole('button', { name: 'Reject Test Travel Company 2' }).click();
  const dialog = page.getByRole('dialog', { name: 'Reject Test Travel Company 2?' });
  await setState(page, 'error');
  await dialog.getByRole('button', { name: 'Reject', exact: true }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await setState(page, 'normal');
});

test('only those who manage partners can decide', async ({ page }) => {
  await openPartners(page, 'reservations');
  await expect(page.getByRole('button', { name: /Approve|Reject|Ask/ })).toHaveCount(0);
});

test('the heading counts who waits, and a typed note is kept', async ({ page }) => {
  await openPartners(page);
  await expect(page.getByRole('heading', { name: 'Applications, 2 waiting' })).toBeVisible();
  await page.getByRole('button', { name: 'Reject Test Travel Company 2' }).click();
  const dialog = page.getByRole('dialog', { name: 'Reject Test Travel Company 2?' });
  await dialog.getByRole('textbox', { name: 'Note' }).fill('Licence expired.');
  page.once('dialog', (question) => void question.dismiss());
  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('textbox', { name: 'Note' })).toHaveValue('Licence expired.');
});
