import assert from 'node:assert/strict';
import { test } from 'node:test';
import { availableAudiences, filterPackages, sortPackages } from './package-filters.ts';

const list = [
  { id: 'a', audiences: ['family', 'couples'], priceMinor: 300, popular: false },
  { id: 'b', audiences: ['couples'], priceMinor: 100, popular: true },
  { id: 'c', audiences: ['thrill'], popular: false },
  { id: 'd', audiences: ['family'], priceMinor: 200, popular: false },
];
const ids = (items: { id: string }[]) => items.map((item) => item.id).join('');

test('all returns everything and keeps order', () => {
  assert.equal(ids(filterPackages(list, 'all')), 'abcd');
});

test('an audience keeps only matching packages', () => {
  assert.equal(ids(filterPackages(list, 'family')), 'ad');
  assert.equal(ids(filterPackages(list, 'couples')), 'ab');
  assert.equal(ids(filterPackages(list, 'luxury')), '');
});

test('filtering does not mutate the input', () => {
  const copy = [...list];
  filterPackages(list, 'thrill');
  sortPackages(list, 'priceAsc');
  assert.deepEqual(list, copy);
});

test('price sorts put unpriced packages last in both directions', () => {
  assert.equal(ids(sortPackages(list, 'priceAsc')), 'bdac');
  assert.equal(ids(sortPackages(list, 'priceDesc')), 'adbc');
});

test('popular sort puts popular first and keeps the rest in order', () => {
  assert.equal(ids(sortPackages(list, 'popular')), 'bacd');
});

test('availableAudiences hides chips with no packages', () => {
  assert.deepEqual(availableAudiences(list, ['family', 'couples', 'thrill', 'luxury']), [
    'family',
    'couples',
    'thrill',
  ]);
});
