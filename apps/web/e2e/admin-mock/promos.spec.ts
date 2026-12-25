import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** Discount codes, on sample data. */
// A table where there is room, a list of cards below; only one of the two is shown.
const rows = (page: Page) =>
  page
    .getByRole('table', { name: 'Codes' })
    .locator('tbody tr')
    .or(page.getByRole('list', { name: 'Codes' }).getByRole('listitem'));
const row = (page: Page, code: string) => rows(page).filter({ hasText: code });

const widthOf = (page: Page) => page.viewportSize()?.width ?? 0;
const isDesktop = (page: Page) => widthOf(page) >= 1280;
// A side panel beside the list on a desktop, a dialog below that.
const editor = (page: Page, name: string) =>
  page.getByRole(isDesktop(page) ? 'region' : 'dialog', { name, exact: true });
/** The on/off control: a button in the table, a switch on a card. */
const toggle = (page: Page, code: string) =>
  isDesktop(page)
    ? page.getByRole('button', { name: new RegExp(`^(Pause|Resume) ${code}$`) })
    : page.getByRole('switch', { name: `${code} is on` });

async function openPromos(page: Page) {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/promos');
  // A phone leaves ended codes out until asked, as its board does.
  const showEnded = page.getByRole('button', { name: 'Show ended codes' });
  await expect(rows(page).first()).toBeVisible();
  if (widthOf(page) < 768) await showEnded.click();
  await expect(rows(page)).toHaveCount(5);
}

test('codes are listed with their figures, and filtered to the live ones', async ({ page }) => {
  await openPromos(page);
  await expect(page.getByText('33 of 150 bookings')).toBeVisible();
  await expect(row(page, 'TESTFIRST')).toContainText('AED 50.00 off');
  await expect(row(page, 'TESTFIRST')).toContainText('Live');
  await expect(row(page, 'TESTSOON')).toContainText('Scheduled');
  await expect(row(page, 'TESTPAST')).toContainText('Ended');
  await assertNoOverflow(page, 'promos');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
  // Revenue per code is shown at every width.
  await expect(row(page, 'TESTFIRST')).toContainText('AED 8,020.00');
  await page.getByRole('tab', { name: /^Ended/ }).click();
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole('tab', { name: /^Live/ }).click();
  await expect(rows(page)).toHaveCount(3);
});

test('a code is added, and mistakes are explained', async ({ page }) => {
  await openPromos(page);
  await page.getByRole('button', { name: /^New (promo )?code$/ }).click();
  const dialog = editor(page, 'New promo code');
  const save = dialog.getByRole('button', { name: 'Save code' });
  const code = dialog.getByRole('textbox', { name: 'Code' });
  await save.click();
  await expect(code).toHaveAttribute('aria-invalid', 'true');
  await expect(code).toBeFocused();
  await code.fill('testfirst');
  await dialog.getByRole('textbox', { name: 'Amount (AED) or percent' }).fill('25');
  await dialog.getByRole('textbox', { name: 'Total uses' }).fill('20');
  await save.click();
  await expect(dialog.getByRole('alert')).toContainText('already exists');
  await code.fill('TESTNEW');
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(row(page, 'TESTNEW')).toContainText('AED 25.00 off');
});

test('a code is edited and paused', async ({ page }) => {
  await openPromos(page);
  await page.getByRole('button', { name: 'Edit TESTFIRST' }).click();
  const dialog = editor(page, 'Edit TESTFIRST');
  await dialog.getByRole('textbox', { name: 'Total uses' }).fill('2');
  await dialog.getByRole('button', { name: 'Save code' }).click();
  await expect(dialog.getByRole('alert')).toContainText('already used');
  await dialog.getByRole('textbox', { name: 'Total uses' }).fill('900');
  await dialog.getByRole('button', { name: 'Save code' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(row(page, 'TESTFIRST')).toContainText('41 of 900 used');
  await toggle(page, 'TESTFIRST').focus();
  await page.keyboard.press(isDesktop(page) ? 'Enter' : 'Space');
  await expect(row(page, 'TESTFIRST')).toContainText('Paused');
  await expect(toggle(page, 'TESTFIRST')).toBeFocused();
});

test('codes need the pricing permission', async ({ page }) => {
  await signInAsStaff(page, undefined, 'finance');
  await gotoLocale(page, '/admin/promos');
  await expect(page.getByText('No access')).toBeVisible();
});

test('leaving the live list by pausing keeps the keyboard in the list', async ({ page }) => {
  await openPromos(page);
  await page.getByRole('tab', { name: /^Live/ }).click();
  await toggle(page, 'TESTFIRST').focus();
  await page.keyboard.press(isDesktop(page) ? 'Enter' : 'Space');
  await expect(rows(page)).toHaveCount(2);
  await expect(page.getByRole('tabpanel')).toBeFocused();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the new-code button stays within reach', async ({ page }) => {
    await openPromos(page);
    await expect(page.getByRole('button', { name: 'New promo code' })).toBeInViewport();
  });
});

test('choosing no tour is explained on the list of tours', async ({ page }) => {
  await openPromos(page);
  await page.getByRole('button', { name: /^New (promo )?code$/ }).click();
  const form = editor(page, 'New promo code');
  await form.getByRole('checkbox', { name: 'Works on all tours' }).uncheck();
  await form.getByRole('button', { name: 'Save code' }).click();
  await expect(form.getByRole('group', { name: 'Tours' })).toHaveAccessibleDescription(
    'Choose at least one tour.',
  );
});

test.describe('at 1280, where the side panel starts', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('every row action stays reachable beside the panel', async ({ page }) => {
    await openPromos(page);
    await page.getByRole('button', { name: 'Edit TESTFIRST' }).click();
    await expect(page.getByRole('region', { name: 'Edit TESTFIRST' })).toHaveCount(1);
    for (const code of ['TESTFIRST', 'TESTPAST']) {
      const edit = page.getByRole('button', { name: `Edit ${code}` });
      await edit.scrollIntoViewIfNeeded();
      await expect(edit).toBeInViewport({ ratio: 0.99 });
    }
    // Nothing is left to scroll sideways, in the page or in a box of it.
    const clipped = await page
      .getByRole('tabpanel')
      .evaluate((panel) =>
        [...panel.querySelectorAll('*')].some(
          (element) =>
            element.getClientRects().length > 0 &&
            getComputedStyle(element).overflowX === 'auto' &&
            element.scrollWidth > element.clientWidth,
        ),
      );
    expect(clipped).toBe(false);
  });

  test('closing the panel returns to the button that opened it last', async ({ page }) => {
    await openPromos(page);
    await page.getByRole('button', { name: 'Edit TESTFIRST' }).click();
    await page.getByRole('button', { name: 'Edit TESTWINTER' }).click();
    const panel = page.getByRole('region', { name: 'Edit TESTWINTER' });
    await panel.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('button', { name: 'Edit TESTWINTER' })).toBeFocused();
  });
});
