import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** Editing a tour: the unsaved draft and its save bar, on sample data. */
const name = (page: Page) => page.getByRole('textbox', { name: 'Name' });
const saveBar = (page: Page) => page.getByRole('region', { name: 'Unsaved changes' });

async function openEvening(page: Page) {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/products');
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await expect(name(page)).toHaveValue('Test Evening Safari');
}

test('changes are listed, and discard puts the saved values back', async ({ page }) => {
  await openEvening(page);
  await expect(saveBar(page)).toHaveCount(0);
  await name(page).fill('Test Sunset Safari');
  await page.getByRole('spinbutton', { name: 'Duration in minutes' }).fill('300');
  await expect(saveBar(page)).toContainText('2 unsaved changes: Name, Duration');
  await expect(page.getByRole('button', { name: 'Copy tour' })).toBeDisabled();
  await assertNoOverflow(page, 'tour edit');
  await saveBar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(name(page)).toHaveValue('Test Evening Safari');
  await expect(saveBar(page)).toHaveCount(0);
});

test('typing the old value back leaves nothing to save', async ({ page }) => {
  await openEvening(page);
  await name(page).fill('Test Evening Safari!');
  await name(page).fill('Test Evening Safari');
  await expect(saveBar(page)).toHaveCount(0);
});

test('saving keeps the change on the tour and in the list', async ({ page }) => {
  await openEvening(page);
  await name(page).fill('Test Sunset Safari  ');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(saveBar(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test Sunset Safari');
  await expect(name(page)).toHaveValue('Test Sunset Safari');
  await page.getByRole('link', { name: 'Tours and pricing' }).first().click();
  await expect(page.getByRole('link', { name: 'Test Sunset Safari' })).toBeVisible();
});

test('a value that cannot be saved is explained and nothing is sent', async ({ page }) => {
  await openEvening(page);
  await name(page).fill('');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Enter the name in English.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test Evening Safari');
});

test('a save that fails says so and keeps what was typed', async ({ page }) => {
  await openEvening(page);
  await name(page).fill('Test Sunset Safari');
  await page.evaluate(() => localStorage.setItem('sa_mock_state', 'error'));
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(saveBar(page).getByRole('alert')).toBeVisible();
  await expect(name(page)).toHaveValue('Test Sunset Safari');
});

test('leaving with unsaved changes asks first', async ({ page }) => {
  await openEvening(page);
  await name(page).fill('Test Sunset Safari');
  const back = page.getByRole('link', { name: 'Tours and pricing' }).first();
  page.once('dialog', (dialog) => void dialog.dismiss());
  await back.click();
  await expect(name(page)).toHaveValue('Test Sunset Safari');
  page.once('dialog', (dialog) => void dialog.accept());
  await back.click();
  await expect(page.getByRole('tabpanel')).toBeVisible();
});

test.describe('at phone width', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the save bar sits above the bottom bar', async ({ page }) => {
    await openEvening(page);
    await name(page).fill('Test Sunset Safari');
    const bar = await saveBar(page).boundingBox();
    const shortcuts = await page.getByRole('navigation', { name: 'Shortcuts' }).boundingBox();
    expect(bar && shortcuts && Math.round(bar.y + bar.height)).toBeLessThanOrEqual(
      Math.round(shortcuts!.y),
    );
  });
});

test('booking terms are saved: service, confirmation and cancellation', async ({ page }) => {
  await openEvening(page);
  await page.getByRole('combobox', { name: 'Service' }).selectOption({ label: 'City tours' });
  await page.getByRole('combobox', { name: 'Confirmation' }).selectOption('on_request');
  await page.getByRole('combobox', { name: 'Cancellation' }).selectOption('partial');
  await page.getByRole('spinbutton', { name: 'Hours before the start' }).fill('48');
  await page.getByRole('spinbutton', { name: 'Refund percent' }).fill('50');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(saveBar(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'Tours and pricing' }).first().click();
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await expect(page.getByRole('spinbutton', { name: 'Refund percent' })).toHaveValue('50');
  await expect(page.getByRole('combobox', { name: 'Service' })).toHaveValue('city-tours');
});

test('a web address in use is refused with the reason', async ({ page }) => {
  await openEvening(page);
  await page.getByRole('textbox', { name: 'Web address' }).fill('test-morning-safari');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(saveBar(page).getByRole('alert')).toContainText(
    'Another tour already uses that web address.',
  );
});

test('the meeting point is checked, and badges can be changed', async ({ page }) => {
  await openEvening(page);
  await page.getByRole('spinbutton', { name: 'Latitude' }).fill('200');
  await page.getByRole('checkbox', { name: 'Top rated' }).check();
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Give the meeting point')).toBeVisible();
  await page.getByRole('spinbutton', { name: 'Latitude' }).fill('25.1');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(saveBar(page)).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Best seller' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Top rated' })).toBeChecked();
  await assertNoOverflow(page, 'tour details');
});
