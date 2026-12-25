import { expect, test, type Page } from '@playwright/test';
import { gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';
import { tourTitle } from './tour-title';

/** A save that worked, followed by a read that did not. */
const setState = (page: Page, state: string) =>
  page.evaluate((value) => localStorage.setItem('sa_mock_state', value), state);

test('the screen stays, says it may be out of date, and can read again', async ({ page }) => {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/products');
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await page.getByRole('button', { name: 'Hide tour' }).click();
  // The change is already on its way with the normal answer; only the next read fails.
  await setState(page, 'error');
  const notice = page.getByRole('alert').filter({ hasText: 'could not be refreshed' });
  await expect(notice).toBeVisible();
  await expect(tourTitle(page)).toHaveText('Test Evening Safari');
  await setState(page, 'normal');
  await notice.getByRole('button', { name: 'Refresh' }).click();
  await expect(notice).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Show tour' })).toBeVisible();
});
