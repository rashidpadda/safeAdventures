import { expect, test } from '@playwright/test';
import { gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** A save that finds the session over keeps what was typed (PHASE2_PLAN, ruled before U14). */
test('a save after the session ended keeps the draft and says what to do', async ({ page }) => {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/products');
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  const name = page.getByRole('textbox', { name: 'Name', exact: true });
  await name.fill('Test Night Safari');
  await page.evaluate(() => localStorage.setItem('sa_mock_state', 'signedOut'));
  const bar = page.getByRole('region', { name: 'Unsaved changes' });
  await bar.getByRole('button', { name: 'Save' }).click();
  await expect(bar.getByRole('alert')).toHaveText(
    'Your session ended. Sign in in a new tab, then save again.',
  );
  await expect(page).toHaveURL(/\/admin\/products\//);
  await expect(name).toHaveValue('Test Night Safari');
  // Signed in again elsewhere: the same draft saves.
  await page.evaluate(() => localStorage.setItem('sa_mock_state', 'normal'));
  await bar.getByRole('button', { name: 'Save' }).click();
  await expect(bar).toHaveCount(0);
  await expect(name).toHaveValue('Test Night Safari');
});
