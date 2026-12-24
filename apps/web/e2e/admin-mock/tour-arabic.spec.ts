import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** The Arabic texts of a tour and its search engine texts, on sample data. */
async function openArabic(page: Page) {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/products');
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await page.getByRole('tab', { name: 'Arabic and SEO' }).click();
}
const bar = (page: Page) => page.getByRole('region', { name: 'Unsaved changes' });
const save = async (page: Page) => {
  await bar(page).getByRole('button', { name: 'Save' }).click();
  await expect(bar(page)).toHaveCount(0);
};

test('Arabic is written beside its English and saved with the page', async ({ page }) => {
  await openArabic(page);
  const name = page.getByRole('textbox', { name: 'Name in Arabic' });
  await expect(name).toHaveAttribute('dir', 'rtl');
  await expect(name).toHaveAttribute('lang', 'ar');
  await name.fill('رحلة تجريبية');
  await page.getByRole('textbox', { name: 'Highlights 1 in Arabic' }).fill('مزية');
  await expect(bar(page)).toContainText('Name');
  await save(page);
  await page.getByRole('tab', { name: 'Details' }).click();
  await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue(
    'Test Evening Safari',
  );
  await page.getByRole('tab', { name: 'Arabic and SEO' }).click();
  await expect(name).toHaveValue('رحلة تجريبية');
  await expect(page.getByRole('textbox', { name: 'Highlights 1 in Arabic' })).toHaveValue('مزية');
  await assertNoOverflow(page, 'arabic tab');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
});

test('search engine texts are edited in both languages, never Arabic alone', async ({ page }) => {
  await openArabic(page);
  const english = page.getByRole('textbox', { name: 'Search title in English' });
  await page.getByRole('textbox', { name: 'Search title in Arabic' }).fill('عنوان');
  await english.fill('');
  await bar(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('tabpanel').getByRole('alert')).toContainText(
    'write the English beside each Arabic text',
  );
  await english.fill('Test search title');
  await save(page);
  await expect(english).toHaveValue('Test search title');
});

test('package and extra names take Arabic where their English is', async ({ page }) => {
  await openArabic(page);
  await page.getByRole('tab', { name: 'Pricing' }).click();
  await page.getByRole('button', { name: 'Edit Test quad bike' }).click();
  const extra = page.getByRole('dialog', { name: 'Edit the extra' });
  const box = extra.getByRole('textbox', { name: 'Name in Arabic' });
  await expect(box).toHaveAttribute('dir', 'rtl');
  await box.fill('دراجة');
  await extra.getByRole('button', { name: 'Save extra' }).click();
  await expect(extra).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit Test quad bike' }).click();
  await expect(box).toHaveValue('دراجة');
  await extra.getByRole('button', { name: 'Cancel' }).click();

  const toggle = page.getByRole('button', { name: 'Details of Standard' });
  if (await toggle.isVisible()) await toggle.click();
  const name = page.getByRole('textbox', { name: 'Name in Arabic' }).first();
  await name.fill('قياسي');
  await save(page);
  await expect(name).toHaveValue('قياسي');
});

test('a problem on this tab is marked on its own box', async ({ page }) => {
  await openArabic(page);
  await page.getByRole('tab', { name: 'Details' }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('');
  await page.getByRole('tab', { name: 'Arabic and SEO' }).click();
  await bar(page).getByRole('button', { name: 'Save' }).click();
  const name = page.getByRole('textbox', { name: 'Name in Arabic' });
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAccessibleDescription('Enter the name in English.');
  await expect(page.getByRole('textbox', { name: 'Summary in Arabic' })).not.toHaveAttribute(
    'aria-invalid',
    'true',
  );
});
