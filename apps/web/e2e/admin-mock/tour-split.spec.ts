import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** At desktop width the tour list stays beside the open tour, as on the board. */
const idOf = (seed: number) => seed.toString(16).padStart(24, '0');
const EVENING = idOf(9000);
const list = (page: Page) => page.getByRole('tabpanel', { name: 'Safaris' });
const heading = (page: Page, level: number) => page.getByRole('heading', { level });

async function open(page: Page, width: number, path = '/admin/products') {
  await page.setViewportSize({ width, height: 900 });
  await signInAsStaff(page);
  await gotoLocale(page, path);
}

test('the list stays beside the tour, and the address names the tour', async ({ page }) => {
  await open(page, 1440);
  await expect(page).toHaveURL(new RegExp(`/admin/products/${EVENING}$`));
  await expect(heading(page, 1)).toHaveText('Tours and pricing');
  await expect(page.getByRole('heading', { level: 2, name: 'Test Evening Safari' })).toBeVisible();
  const open_ = list(page).getByRole('link', { name: 'Test Evening Safari' });
  await expect(open_).toHaveAttribute('aria-current', 'page');

  await list(page).getByRole('link', { name: 'Test Morning Safari' }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/products/${idOf(9002)}$`));
  await expect(page.getByRole('heading', { level: 2, name: 'Test Morning Safari' })).toBeVisible();
  const left = await list(page).boundingBox();
  const right = await page.getByRole('tablist', { name: 'Parts of the tour' }).boundingBox();
  expect(left && right && left.x + left.width <= right.x).toBe(true);

  for (const name of ['Details', 'Pricing', 'Inclusions', 'Photos', 'Arabic and SEO']) {
    const tab = page.getByRole('tab', { name });
    if ((await tab.count()) === 0) continue;
    await tab.click();
    await assertNoOverflow(page, name);
  }
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
  ).toEqual([]);
});

test('a change to the open tour shows in the list', async ({ page }) => {
  await open(page, 1440, `/admin/products/${EVENING}`);
  const row = list(page).getByRole('listitem').filter({ hasText: 'Test Evening Safari' });
  await expect(row).toContainText('Live');
  await page.getByRole('button', { name: 'Hide tour' }).click();
  await expect(row).toContainText('Hidden');
});

test('a tour outside the safaris opens its own group', async ({ page }) => {
  await open(page, 1440, `/admin/products/${idOf(9001)}`);
  await expect(page.getByRole('tab', { name: /^Experiences/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

test('unsaved edits survive a narrower window, and another tour asks first', async ({ page }) => {
  await open(page, 1440, `/admin/products/${EVENING}`);
  const name = page.locator('#tour-title');
  await name.fill('Half typed');
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(name).toHaveValue('Half typed');
  await page.setViewportSize({ width: 1440, height: 900 });
  page.once('dialog', (ask) => void ask.dismiss());
  await list(page).getByRole('link', { name: 'Test Morning Safari' }).click();
  await expect(page).toHaveURL(new RegExp(`${EVENING}$`));
  page.once('dialog', (ask) => void ask.dismiss());
  await page.getByRole('button', { name: 'New tour' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('below 1440 the list and the tour are separate pages', async ({ page }) => {
  await open(page, 1280);
  await expect(list(page)).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/products$/);
  await list(page).getByRole('link', { name: 'Test Evening Safari' }).click();
  await expect(heading(page, 1)).toHaveText('Test Evening Safari');
  await expect(list(page)).toHaveCount(0);
});

test('a read that fails keeps the list on screen', async ({ page }) => {
  await open(page, 1440, `/admin/products/${EVENING}`);
  await expect(list(page).getByRole('listitem')).toHaveCount(3);
  await page.getByRole('button', { name: 'Hide tour' }).click();
  // The change is already on its way with the normal answer; only the reads after it fail.
  await page.evaluate(() => localStorage.setItem('sa_mock_state', 'error'));
  await expect(page.getByRole('alert').filter({ hasText: 'could not be refreshed' })).toBeVisible();
  await expect(list(page).getByRole('listitem')).toHaveCount(3);
});

test('deleting the open tour opens another', async ({ page }) => {
  await open(page, 1440, `/admin/products/${EVENING}`);
  await page.getByRole('button', { name: 'Delete tour' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/products/${idOf(9002)}$`));
  await expect(list(page).getByRole('listitem')).toHaveCount(2);
});

/** How far the price table reaches past the inside of its card. */
const overhang = (table: Element) => {
  const card = table.closest('section')!;
  const inside =
    card.getBoundingClientRect().right - parseFloat(getComputedStyle(card).paddingRight);
  return Math.round(table.getBoundingClientRect().right - inside);
};

test('the price table stays inside its card at every table width', async ({ page }) => {
  await open(page, 1440, `/admin/products/${EVENING}`);
  await page.getByRole('tab', { name: 'Pricing' }).click();
  const table = page.getByRole('table', { name: 'Packages', exact: true });
  await expect(table).toBeVisible();
  const longNames = () =>
    table.locator('tbody th').evaluateAll((cells) => {
      for (const cell of cells) cell.firstChild!.textContent = 'Premium sunset Internationalmajlis';
    });
  // Below 1280 the packages are cards, not a table.
  for (const width of [1280, 1440, 1536, 1680]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(table).toBeVisible();
    expect(await table.evaluate(overhang), `${width}`).toBeLessThanOrEqual(0);
    // Five figures before the point still show whole in the narrowed box.
    const price = table.getByRole('textbox', { name: 'Adult' }).first();
    await price.fill('99999.00');
    expect(await price.evaluate((box) => box.scrollWidth - box.clientWidth), `${width}`).toBe(0);
    await longNames();
    expect(await table.evaluate(overhang), `${width}, long name`).toBeLessThanOrEqual(0);
  }
});

test('retrying a list that failed to load opens a tour', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInAsStaff(page, 'error');
  await gotoLocale(page, '/admin/products');
  const retry = page.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible();
  await page.evaluate(() => localStorage.setItem('sa_mock_state', 'normal'));
  await retry.click();
  await expect(page).toHaveURL(new RegExp(`/admin/products/${EVENING}$`));
});
