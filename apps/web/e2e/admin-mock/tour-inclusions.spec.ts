import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** The tour's lists, itinerary and questions, on sample data. */
const saveBar = (page: Page) => page.getByRole('region', { name: 'Unsaved changes' });
const list = (page: Page, name: string) => page.getByRole('group', { name, exact: true });
const save = async (page: Page) => {
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(saveBar(page)).toHaveCount(0);
};

async function openInclusions(page: Page) {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/products');
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await page.getByRole('tab', { name: 'Inclusions' }).click();
  await expect(list(page, 'Highlights')).toBeVisible();
}

test('the tab holds every list, fits the screen and passes axe', async ({ page }) => {
  await openInclusions(page);
  for (const name of [
    'Highlights',
    'Included',
    'Not included',
    'Good to know',
    'What to bring',
    'Pickup areas',
    'Itinerary',
    'Questions and answers',
  ]) {
    await expect(list(page, name)).toBeVisible();
  }
  await assertNoOverflow(page, 'tour inclusions');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
});

test('rows are added, moved and removed, and saved in that order', async ({ page }) => {
  await openInclusions(page);
  const included = list(page, 'Included');
  await included.getByRole('button', { name: 'Add to Included' }).click();
  await expect(included.getByRole('textbox', { name: 'Included 2' })).toBeFocused();
  await page.keyboard.type('Test barbecue dinner');
  await included.getByRole('button', { name: 'Move Included 2 up' }).click();
  await save(page);
  await page.getByRole('link', { name: 'Tours and pricing' }).first().click();
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await page.getByRole('tab', { name: 'Inclusions' }).click();
  await expect(included.getByRole('textbox', { name: 'Included 1' })).toHaveValue(
    'Test barbecue dinner',
  );
  await included.getByRole('button', { name: 'Remove Included 1' }).click();
  await expect(included.getByRole('textbox')).toHaveCount(1);
  await expect(included.getByRole('button', { name: 'Add to Included' })).toBeFocused();
});

test('an empty row is not saved, and the draft survives changing tabs', async ({ page }) => {
  await openInclusions(page);
  await list(page, 'Highlights').getByRole('button', { name: 'Add to Highlights' }).click();
  await list(page, 'Itinerary').getByRole('button', { name: 'Add to Itinerary' }).click();
  await page.getByRole('textbox', { name: 'Itinerary 2 Title' }).fill('Test camp');
  await page.getByRole('tab', { name: 'Details' }).click();
  await expect(saveBar(page)).toContainText('2 unsaved changes: Highlights, Itinerary');
  await save(page);
  await page.getByRole('tab', { name: 'Inclusions' }).click();
  await expect(list(page, 'Highlights').getByRole('textbox')).toHaveCount(1);
  await expect(page.getByRole('textbox', { name: 'Itinerary 2 Title' })).toHaveValue('Test camp');
});

test('a question and its answer are edited together', async ({ page }) => {
  await openInclusions(page);
  await page.getByRole('textbox', { name: 'Questions and answers 1 Answer' }).fill('Yes, always.');
  await expect(saveBar(page)).toContainText('Questions and answers');
  await save(page);
});

test('moving a row with the keyboard keeps the focus on that row', async ({ page }) => {
  await openInclusions(page);
  const highlights = list(page, 'Highlights');
  for (const text of ['Test second', 'Test third']) {
    await highlights.getByRole('button', { name: 'Add to Highlights' }).click();
    await page.keyboard.type(text);
  }
  const box = (number: number) => highlights.getByRole('textbox', { name: `Highlights ${number}` });
  await highlights.getByRole('button', { name: 'Move Highlights 3 up' }).press('Enter');
  await expect(highlights.getByRole('button', { name: 'Move Highlights 2 up' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(box(1)).toHaveValue('Test third');
  // At the top its up arrow is off, so the focus goes to the down arrow of the same row.
  await expect(highlights.getByRole('button', { name: 'Move Highlights 1 down' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(box(2)).toHaveValue('Test third');
  await expect(highlights.getByRole('button', { name: 'Move Highlights 2 down' })).toBeFocused();
});

test('the two boxes of a stop and of a question are labelled on screen', async ({ page }) => {
  await openInclusions(page);
  await list(page, 'Itinerary').getByRole('button', { name: 'Add to Itinerary' }).click();
  for (const [group, labels] of [
    ['Itinerary', ['Title', 'Description']],
    ['Questions and answers', ['Question', 'Answer']],
  ] as const) {
    for (const label of labels) {
      await expect(list(page, group).getByText(label, { exact: true }).last()).toBeVisible();
    }
  }
});
