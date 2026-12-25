import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';
import { tourTitle } from './tour-title';

/** Packages and base prices of a tour, on sample data. */
const saveBar = (page: Page) => page.getByRole('region', { name: 'Unsaved changes' });
/** The desktop layout is the board's table; below it each package is a card. */
const isTable = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1280;
/** Where a package's prices, capacity and on-sale switch are. */
const card = (page: Page, name: string) =>
  isTable(page)
    ? page.getByRole('row').filter({ has: page.getByRole('rowheader', { name }) })
    : page.getByRole('region', { name, exact: true });
/** Where its other boxes are: in the card, or opened under its row. */
async function more(page: Page, name: string) {
  if (!isTable(page)) return card(page, name);
  const button = page.getByRole('button', { name: `Details of ${name}` });
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  return page.getByRole('group', { name: `Details of ${name}` });
}
const save = async (page: Page) => {
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(saveBar(page)).toHaveCount(0);
};

async function openPricing(page: Page) {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/products');
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await page.getByRole('tab', { name: 'Pricing' }).click();
  await expect(card(page, 'Standard')).toBeVisible();
}
const reopen = async (page: Page) => {
  await page.getByRole('link', { name: 'Tours and pricing' }).first().click();
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await page.getByRole('tab', { name: 'Pricing' }).click();
};

test('the tab shows each package, fits the screen and passes axe', async ({ page }) => {
  await openPricing(page);
  await expect(card(page, 'Standard').getByRole('textbox', { name: 'Adult' })).toHaveValue(
    '129.00',
  );
  await expect(card(page, 'Private').getByRole('textbox', { name: 'Per vehicle' })).toHaveValue(
    '258.00',
  );
  await assertNoOverflow(page, 'tour pricing');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
});

test('a price is saved to the fils and moves the "from" price', async ({ page }) => {
  await openPricing(page);
  await card(page, 'Standard').getByRole('textbox', { name: 'Adult' }).fill('100.29');
  await expect(page.getByText('Website "from" price: AED 100.29')).toBeVisible();
  await expect(saveBar(page)).toContainText('1 unsaved change: Package: Standard');
  await save(page);
  await reopen(page);
  await expect(card(page, 'Standard').getByRole('textbox', { name: 'Adult' })).toHaveValue(
    '100.29',
  );
  await expect(page.getByRole('main')).toContainText('From AED 100.29');
});

test('bad values are explained, and nothing at all is sent', async ({ page }) => {
  await openPricing(page);
  await card(page, 'Standard').getByRole('textbox', { name: 'Adult' }).fill('12.345');
  await (await more(page, 'Private')).getByRole('spinbutton', { name: 'Most guests' }).fill('0');
  await page.getByRole('tab', { name: 'Details' }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Test Sunset Safari');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(saveBar(page)).toContainText('Fix Package: Standard, Package: Private');
  await expect(tourTitle(page)).toHaveText('Test Evening Safari');
});

test('a package is taken off sale, and discard restores', async ({ page }) => {
  await openPricing(page);
  const offered = card(page, 'Private').getByRole('checkbox', { name: 'Offered on the website' });
  await offered.uncheck();
  await saveBar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(offered).toBeChecked();
  await offered.uncheck();
  await save(page);
  await reopen(page);
  await expect(offered).not.toBeChecked();
});

test('a package is added from its own dialog, and the page draft stays', async ({ page }) => {
  await openPricing(page);
  await card(page, 'Standard').getByRole('textbox', { name: 'Adult' }).fill('130');
  await page.getByRole('button', { name: 'Add package' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a package' });
  await dialog.getByRole('button', { name: 'Add package' }).click();
  await expect(dialog.getByText('Enter the package name in English.')).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Package name', exact: true }).fill('Test Sunset');
  await dialog.getByRole('textbox', { name: 'Departure times' }).fill('17:00');
  await dialog.getByRole('spinbutton', { name: 'Capacity per departure' }).fill('20');
  await dialog.getByRole('textbox', { name: 'Adult' }).fill('99.50');
  await dialog.getByRole('textbox', { name: 'Child' }).fill('60');
  await dialog.getByRole('textbox', { name: 'Infant' }).fill('0');
  await assertNoOverflow(page, 'new package dialog');
  await dialog.getByRole('button', { name: 'Add package' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(card(page, 'Test Sunset')).toBeVisible();
  await expect(card(page, 'Standard').getByRole('textbox', { name: 'Adult' })).toHaveValue('130');
  await expect(saveBar(page)).toContainText('1 unsaved change: Package: Standard');
  await expect(page.getByText('Website "from" price: AED 99.50')).toBeVisible();
});

test('a package that cannot be added says so and keeps what was typed', async ({ page }) => {
  await openPricing(page);
  await page.getByRole('button', { name: 'Add package' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a package' });
  await dialog.getByRole('textbox', { name: 'Package name', exact: true }).fill('Test Sunset');
  await dialog.getByRole('textbox', { name: 'Departure times' }).fill('17:00');
  await dialog.getByRole('spinbutton', { name: 'Capacity per departure' }).fill('20');
  await dialog.getByRole('textbox', { name: 'Adult' }).fill('99');
  await page.evaluate(() => localStorage.setItem('sa_mock_state', 'error'));
  await dialog.getByRole('button', { name: 'Add package' }).click();
  await expect(dialog.getByRole('alert').last()).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Package name', exact: true })).toHaveValue(
    'Test Sunset',
  );
});

test('each allowed guest type needs a price, and a hidden box is never saved', async ({ page }) => {
  await openPricing(page);
  const child = card(page, 'Standard').getByRole('textbox', { name: 'Child' });
  await child.fill('');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Price every guest type').first()).toBeVisible();
  await child.fill('abc');
  const details = await more(page, 'Standard');
  await details.getByRole('checkbox', { name: 'Children can book' }).uncheck();
  await save(page);
  await reopen(page);
  await (await more(page, 'Standard')).getByRole('checkbox', { name: 'Children can book' }).check();
  // Switching a guest type off drops its price, so it is asked for again.
  await expect(child).toHaveValue('');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Price every guest type').first()).toBeVisible();
});

test('an adult price of nothing and a time listed twice are refused', async ({ page }) => {
  await openPricing(page);
  await card(page, 'Standard').getByRole('textbox', { name: 'Adult' }).fill('0');
  const details = await more(page, 'Standard');
  await details.getByRole('textbox', { name: 'Departure times' }).fill('08:00, 08:00');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Price every guest type').first()).toBeVisible();
  await expect(page.getByText('each once')).toBeVisible();
});

test('a changed price shows the old one, and an emptied one shows no "from" price', async ({
  page,
}) => {
  await openPricing(page);
  const adult = card(page, 'Standard').getByRole('textbox', { name: 'Adult' });
  await adult.fill('139');
  const note = card(page, 'Standard').getByText('Was AED 129.00');
  // Not merely present: clear of the save bar while the price is being typed.
  await expect
    .poll(async () => {
      const noted = await note.boundingBox();
      const bar = await saveBar(page).boundingBox();
      return noted && bar && Math.round(noted.y + noted.height - bar.y);
    })
    .toBeLessThanOrEqual(0);
  await adult.fill('');
  await expect(page.getByText('Website "from" price: —')).toBeVisible();
});

test('the desktop layout is the packages table', async ({ page }) => {
  await openPricing(page);
  await expect(page.getByRole('table', { name: 'Packages' })).toHaveCount(isTable(page) ? 1 : 0);
  if (!isTable(page)) return;
  const packages = page.getByRole('table', { name: 'Packages' });
  await expect(packages.getByRole('columnheader')).toHaveText([
    'Package',
    'Adult or vehicle',
    'Child',
    'Infant',
    'Capacity per departure',
    'On sale',
    'Details',
  ]);
});

test('the new package dialog is kind to mistakes', async ({ page }) => {
  await openPricing(page);
  await page.getByRole('button', { name: 'Add package' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a package' });
  await dialog.getByRole('button', { name: 'Add package' }).click();
  // The first wrong box takes the focus, and its message goes once it is being corrected.
  const name = dialog.getByRole('textbox', { name: 'Package name', exact: true });
  await expect(name).toBeFocused();
  await name.fill('Test Sunset');
  await expect(dialog.getByText('Enter the package name in English.')).toHaveCount(0);
  page.once('dialog', (question) => void question.dismiss());
  await page.keyboard.press('Escape');
  await expect(name).toHaveValue('Test Sunset');
  page.once('dialog', (question) => void question.accept());
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('writing the same amount another way shows no old price', async ({ page }) => {
  await openPricing(page);
  await card(page, 'Standard').getByRole('textbox', { name: 'Adult' }).fill('129');
  await expect(page.getByText('Was AED')).toHaveCount(0);
  await expect(saveBar(page)).toHaveCount(0);
});

test.describe('the packages table', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('the on-sale switch is big enough to tap, and a row with an error can be closed', async ({
    page,
  }) => {
    await openPricing(page);
    const area = card(page, 'Standard')
      .locator('label')
      .filter({
        has: page.getByRole('checkbox', { name: 'Offered on the website' }),
      });
    const box = await area.boundingBox();
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
    const details = await more(page, 'Standard');
    await details.getByRole('textbox', { name: 'Departure times' }).fill('25:00');
    await saveBar(page).getByRole('button', { name: 'Save' }).click();
    await expect(details).toBeVisible();
    const toggle = page.getByRole('button', { name: 'Details of Standard' });
    await toggle.click();
    await expect(details).toHaveCount(0);
    // Saving again with the same mistake opens it again, or the mistake stays out of sight.
    await saveBar(page).getByRole('button', { name: 'Save' }).click();
    await expect(details).toBeVisible();
  });
});
