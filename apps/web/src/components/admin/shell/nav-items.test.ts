import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bottomBarItems, isCurrentPath, visibleNavGroups } from './nav-items.ts';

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

test('the dashboard is listed only once it has data; otherwise the menu is as before', () => {
  const owner = ['bookings.read'] as const;
  for (const source of ['mock', 'live'] as const) {
    assert.deepEqual(
      visibleNavGroups(owner, source)[0]?.items.map((item) => item.href),
      ['/admin', '/admin/bookings-classic'],
    );
  }
  assert.deepEqual(
    visibleNavGroups(owner, 'unavailable')[0]?.items.map((item) => item.id),
    ['bookings'],
  );
});

test('/admin is current only on itself, not on every admin screen', () => {
  assert.equal(isCurrentPath('/admin', '/admin'), true);
  assert.equal(isCurrentPath('/admin/bookings', '/admin'), false);
});

test('the phone bar follows the sidebar: no entry without a permission or a screen', () => {
  const ids = (...args: Parameters<typeof bottomBarItems>) =>
    bottomBarItems(...args).map((item) => item.id);
  assert.deepEqual(ids(['bookings.read'], 'mock'), ['dashboard', 'bookings']);
  assert.deepEqual(ids(['bookings.read'], 'unavailable'), ['bookings']);
  assert.deepEqual(ids(['content.write'], 'mock'), []);
});

test('the team is listed for those who manage it, once it has data', () => {
  const system = (source: 'mock' | 'unavailable') =>
    visibleNavGroups(['team.manage'], 'unavailable', source).flatMap((group) => group.items);
  assert.deepEqual(
    system('mock').map((item) => item.href),
    ['/admin/team'],
  );
  assert.deepEqual(system('unavailable'), []);
});

test('the calendar is listed for catalogue staff, once it has data', () => {
  const operations = (source: 'mock' | 'unavailable') =>
    visibleNavGroups(['catalog.write'], 'unavailable', 'unavailable', source)
      .flatMap((group) => group.items)
      .map((item) => item.href);
  assert.ok(operations('mock').includes('/admin/calendar'));
  assert.ok(!operations('unavailable').includes('/admin/calendar'));
});
