import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isCurrentPath, visibleNavGroups } from './nav-items.ts';

const hrefs = (permissions: Parameters<typeof visibleNavGroups>[0]) =>
  visibleNavGroups(permissions).flatMap((group) => group.items.map((item) => item.href));

test('an owner sees every screen that exists', () => {
  assert.deepEqual(hrefs(['bookings.read', 'catalog.write', 'content.write', 'settings.write']), [
    '/admin/bookings-classic',
    '/admin/products',
    '/admin/content/categories',
    '/admin/content/home',
    '/admin/content/website-text',
    '/admin/content/journal',
    '/admin/settings',
  ]);
});

test('a role only sees its own screens, and empty groups disappear', () => {
  const groups = visibleNavGroups(['bookings.read']);
  assert.deepEqual(
    groups.map((group) => group.id),
    ['operations'],
  );
  assert.deepEqual(visibleNavGroups([]), []);
});

test('a screen stays selected on its sub-pages only', () => {
  assert.equal(isCurrentPath('/admin/products', '/admin/products'), true);
  assert.equal(isCurrentPath('/admin/products/abc', '/admin/products'), true);
  assert.equal(isCurrentPath('/admin/products-old', '/admin/products'), false);
});
