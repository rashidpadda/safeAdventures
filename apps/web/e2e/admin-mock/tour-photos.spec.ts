import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** The tour's photo, on sample data. */
const saveBar = (page: Page) => page.getByRole('region', { name: 'Unsaved changes' });
const preview = (page: Page) => page.getByRole('tabpanel').getByRole('img');
const upload = (page: Page, name: string, mimeType: string, bytes: number) =>
  page
    .getByLabel('Upload a photo')
    .setInputFiles({ name, mimeType, buffer: Buffer.alloc(bytes, 1) });

async function openPhotos(page: Page) {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/products');
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await page.getByRole('tab', { name: 'Photos' }).click();
  await expect(preview(page)).toHaveAttribute('src', /dune-bashing/);
}

test('a library photo is chosen and saved', async ({ page }) => {
  await openPhotos(page);
  await page.getByRole('combobox', { name: 'Photo library' }).selectOption('camel');
  await expect(preview(page)).toHaveAttribute('src', /camel/);
  await expect(saveBar(page)).toContainText('1 unsaved change: Photo');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(saveBar(page)).toHaveCount(0);
  await assertNoOverflow(page, 'tour photos');
});

test('only an https link is accepted', async ({ page }) => {
  await openPhotos(page);
  const link = page.getByRole('textbox', { name: 'Or a link to a photo' });
  await link.fill('http://example.test/photo.jpg');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(
    page.getByText('Use a library photo or a link starting with https://'),
  ).toBeVisible();
});

test('a link is saved only when its photo loads', async ({ page }) => {
  await page.route('https://photos.example.test/**', (route) =>
    route.request().url().endsWith('missing.jpg')
      ? route.fulfill({ status: 404 })
      : route.fulfill({
          contentType: 'image/png',
          body: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
            'base64',
          ),
        }),
  );
  await openPhotos(page);
  const link = page.getByRole('textbox', { name: 'Or a link to a photo' });
  await link.fill('https://photos.example.test/missing.jpg');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('This photo could not be loaded.')).toBeVisible();
  await expect(saveBar(page)).toContainText('1 unsaved change');
  await link.fill('https://photos.example.test/found.jpg');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(saveBar(page)).toHaveCount(0);
});

test('upload is checked here, and says it is not available on sample data', async ({ page }) => {
  await openPhotos(page);
  await upload(page, 'note.txt', 'text/plain', 10);
  await expect(page.getByRole('tabpanel').getByRole('alert')).toContainText(
    'Choose a JPEG, PNG or WebP photo.',
  );
  await upload(page, 'big.png', 'image/png', 3 * 1024 * 1024 + 1);
  await expect(page.getByRole('tabpanel').getByRole('alert')).toContainText(
    'The photo is larger than 3 MB.',
  );
  await upload(page, 'small.png', 'image/png', 10);
  await expect(page.getByRole('tabpanel').getByRole('alert')).toContainText(
    'Upload is not available on sample data.',
  );
  // Nothing pretends to have been uploaded.
  await expect(preview(page)).toHaveAttribute('src', /dune-bashing/);
  await expect(saveBar(page)).toHaveCount(0);
});

test('the link box takes links only, and says when one is too long', async ({ page }) => {
  await openPhotos(page);
  const link = page.getByRole('textbox', { name: 'Or a link to a photo' });
  await link.pressSequentially('camel');
  await expect(link).toHaveValue('camel');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(
    page.getByText('Use a library photo or a link starting with https://'),
  ).toBeVisible();
  await link.fill(`https://example.test/${'a'.repeat(500)}`);
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('at most 500 characters')).toBeVisible();
});
