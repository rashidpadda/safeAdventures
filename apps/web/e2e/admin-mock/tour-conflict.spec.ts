import { expect, test, type Page } from '@playwright/test';
import { gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** Someone else saves the same tour: nothing of theirs is overwritten (BACKEND_PLAN B35). */
const saveBar = (page: Page) => page.getByRole('region', { name: 'Unsaved changes' });
const highlights = (page: Page) => page.getByRole('group', { name: 'Highlights', exact: true });
const second = (page: Page) => highlights(page).getByRole('textbox', { name: 'Highlights 2' });
const setState = (page: Page, state: string) =>
  page.evaluate((value) => localStorage.setItem('sa_mock_state', value), state);
const save = (page: Page) => saveBar(page).getByRole('button', { name: 'Save' }).click();

test('a list saved over by someone else is refused, then offered to be discarded', async ({
  page,
}) => {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/products');
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await page.getByRole('tab', { name: 'Inclusions' }).click();
  await highlights(page).getByRole('button', { name: 'Add to Highlights' }).click();
  await page.keyboard.type('My own highlight');

  // Their save lands between this screen's read and its write.
  await setState(page, 'changedElsewhere');
  await save(page);
  await expect(saveBar(page).getByRole('alert')).toContainText('Someone else changed this');
  await expect(second(page)).toHaveValue('My own highlight');

  await setState(page, 'normal');
  await save(page);
  await expect(saveBar(page)).toContainText('Someone else changed Highlights');
  await expect(second(page)).toHaveValue('My own highlight');

  await saveBar(page).getByRole('button', { name: 'Discard my change to it' }).click();
  await expect(second(page)).toHaveValue('Added by someone else');
  await expect(saveBar(page)).toHaveCount(0);
});
