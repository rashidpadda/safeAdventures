import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** Who can sign in to the admin, on sample staff. */
// A table where there is room, a list of cards on a phone; only one of the two is shown.
const rows = (page: Page) =>
  page
    .getByRole('table', { name: 'Team' })
    .locator('tbody tr')
    .or(page.getByRole('list', { name: 'Team' }).getByRole('listitem'));
const row = (page: Page, name: string) => rows(page).filter({ hasText: name });
const setState = (page: Page, state: string) =>
  page.evaluate((value) => localStorage.setItem('sa_mock_state', value), state);

async function openTeam(page: Page) {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/team');
  await expect(rows(page)).toHaveCount(5);
}

test('the team is listed with roles, and what each role can do', async ({ page }) => {
  await openTeam(page);
  await expect(row(page, 'Test Staff 01')).toContainText('Owner');
  await expect(row(page, 'Test Staff 01')).toContainText('You');
  await expect(row(page, 'Test Staff 01').getByRole('button')).toHaveCount(0);
  await expect(row(page, 'Test Staff 05')).toContainText('Off');
  await expect(row(page, 'Test Staff 04')).toContainText('Invite sent');
  await expect(row(page, 'Test Staff 04')).not.toContainText('Active');
  await expect(page.getByRole('table', { name: 'What each role can do' })).toBeVisible();
  await assertNoOverflow(page, 'team');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
});

test('someone is invited, and mistakes are explained', async ({ page }) => {
  await openTeam(page);
  await page.getByRole('button', { name: 'Invite someone' }).click();
  const dialog = page.getByRole('dialog', { name: 'Invite someone' });
  const send = dialog.getByRole('button', { name: 'Send invitation' });
  await send.click();
  await expect(dialog.getByRole('textbox', { name: 'Name' })).toBeFocused();
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Test Staff 09');
  await dialog.getByRole('textbox', { name: 'Email' }).fill('staff02@example.test');
  await send.click();
  await expect(dialog.getByRole('alert')).toContainText('already has an account');
  await dialog.getByRole('textbox', { name: 'Email' }).fill('staff09@example.test');
  await send.click();
  await expect(dialog).toHaveCount(0);
  await expect(row(page, 'Test Staff 09')).toContainText('Reservations');
  await expect(row(page, 'Test Staff 09')).toContainText('Invite sent');
});

test('a role is changed, and switching someone off asks first', async ({ page }) => {
  await openTeam(page);
  await page.getByRole('button', { name: 'Change role of Test Staff 03' }).click();
  const dialog = page.getByRole('dialog', { name: 'Change the role of Test Staff 03' });
  await dialog.getByRole('combobox', { name: 'Role' }).selectOption('finance');
  await dialog.getByRole('button', { name: 'Save role' }).click();
  await expect(row(page, 'Test Staff 03')).toContainText('Finance');

  await page.getByRole('button', { name: 'Switch off Test Staff 03' }).click();
  const confirm = page.getByRole('dialog', { name: 'Switch off Test Staff 03?' });
  await confirm.getByRole('button', { name: 'Keep on' }).click();
  await expect(row(page, 'Test Staff 03')).toContainText('Active');
  await page.getByRole('button', { name: 'Switch off Test Staff 03' }).click();
  await confirm.getByRole('button', { name: 'Switch off', exact: true }).click();
  await expect(row(page, 'Test Staff 03')).toContainText('Off');
  await expect(page.getByRole('button', { name: 'Switch on Test Staff 03' })).toBeFocused();
});

test('a failed change says so', async ({ page }) => {
  await openTeam(page);
  await setState(page, 'error');
  await page.getByRole('button', { name: 'Switch off Test Staff 02' }).click();
  const confirm = page.getByRole('dialog', { name: 'Switch off Test Staff 02?' });
  await confirm.getByRole('button', { name: 'Switch off', exact: true }).click();
  await expect(confirm.getByRole('alert')).toBeVisible();
  await setState(page, 'normal');
});

test('only an owner sees the team', async ({ page }) => {
  await signInAsStaff(page, undefined, 'admin');
  await gotoLocale(page, '/admin/team');
  await expect(page.getByText('No access')).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
});

test('switching someone on says what that does', async ({ page }) => {
  await openTeam(page);
  await page.getByRole('button', { name: 'Switch on Test Staff 05' }).click();
  const dialog = page.getByRole('dialog', { name: 'Switch on Test Staff 05' });
  await expect(dialog).toContainText('can sign in again');
  await expect(dialog).not.toContainText('new role');
});

test('a typed invitation is not lost by accident, and errors clear on typing', async ({ page }) => {
  await openTeam(page);
  await page.getByRole('button', { name: 'Invite someone' }).click();
  const dialog = page.getByRole('dialog', { name: 'Invite someone' });
  await dialog.getByRole('button', { name: 'Send invitation' }).click();
  const name = dialog.getByRole('textbox', { name: 'Name' });
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await name.fill('Test Staff 09');
  await expect(name).not.toHaveAttribute('aria-invalid', 'true');
  page.once('dialog', (question) => void question.dismiss());
  await page.keyboard.press('Escape');
  await expect(name).toHaveValue('Test Staff 09');
  page.once('dialog', (question) => void question.accept());
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});
