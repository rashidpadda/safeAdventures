import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EMPTY_FILTERS,
  activeFilters,
  applyFilters,
  availableToggles,
  categoryChip,
  countOptions,
  durationBucket,
  itemStyles,
  mostPopularSlug,
  removeFilter,
  seedHasHotelPickup,
  sortItems,
  toggleValue,
  type ListingFilters,
  type ListingItem,
} from './listing-filters.ts';

function item(slug: string, patch: Partial<ListingItem> = {}): ListingItem {
  return {
    slug,
    durationMinutes: 300,
    fromPriceMinor: 10000,
    ratingAvg: 4.5,
    ratingCount: 10,
    confirmationType: 'instant',
    freeCancellation: true,
    kinds: ['shared'],
    safari: { section: 'evening' },
    ...patch,
  };
}

const list: ListingItem[] = [
  item('eve', { durationMinutes: 240, fromPriceMinor: 12900, ratingAvg: 4.9, ratingCount: 386 }),
  item('morn', {
    safari: { section: 'morning' },
    durationMinutes: 241,
    fromPriceMinor: 14900,
    ratingAvg: 4.7,
    ratingCount: 120,
  }),
  item('over', {
    safari: { section: 'overnight' },
    durationMinutes: 960,
    fromPriceMinor: 39900,
    ratingAvg: 4.0,
    ratingCount: 40,
    confirmationType: 'on_request',
    freeCancellation: false,
    kinds: ['shared', 'private'],
    hotelPickup: true,
  }),
  item('vip', {
    safari: { section: 'private' },
    durationMinutes: 420,
    fromPriceMinor: 54900,
    kinds: ['vip'],
    hotelPickup: true,
  }),
  item('buggy', {
    safari: { section: 'buggy' },
    durationMinutes: 90,
    fromPriceMinor: 19900,
    ratingAvg: 4.2,
    ratingCount: 0,
  }),
  item('camel', { safari: { section: 'camel' }, durationMinutes: 600, fromPriceMinor: 9900 }),
  item('nosec', { safari: null }),
];
const ids = (items: { slug: string }[]) => items.map((i) => i.slug).join(',');
const f = (patch: Partial<ListingFilters>): ListingFilters => ({ ...EMPTY_FILTERS, ...patch });

test('chip mapping: buggy and quad are Adventure, camel and unknown sections have no chip', () => {
  assert.equal(categoryChip({ safari: { section: 'evening' } }), 'evening');
  assert.equal(categoryChip({ safari: { section: 'buggy' } }), 'adventure');
  assert.equal(categoryChip({ safari: { section: 'quad' } }), 'adventure');
  assert.equal(categoryChip({ safari: { section: 'balloon' } }), 'balloon');
  assert.equal(categoryChip({ safari: { section: 'camel' } }), null);
  assert.equal(categoryChip({ safari: { section: 'dinner' } }), null);
  assert.equal(categoryChip({ safari: null }), null);
  assert.equal(categoryChip({}), null);
});

test('duration buckets have exact edges and a gap between 7 and 12 hours', () => {
  assert.equal(durationBucket(90), 'short');
  assert.equal(durationBucket(240), 'short');
  assert.equal(durationBucket(241), 'half');
  assert.equal(durationBucket(420), 'half');
  assert.equal(durationBucket(421), null);
  assert.equal(durationBucket(719), null);
  assert.equal(durationBucket(720), 'overnight');
  assert.equal(durationBucket(1440), 'overnight');
});

test('styles come from variant kinds in a fixed order and ignore unknown kinds', () => {
  assert.deepEqual(itemStyles({ kinds: ['vip', 'shared'] }), ['shared', 'vip']);
  assert.deepEqual(itemStyles({ kinds: ['standard'] }), []);
});

test('no filters keeps everything in order', () => {
  assert.equal(ids(applyFilters(list, EMPTY_FILTERS)), 'eve,morn,over,vip,buggy,camel,nosec');
});

test('chip filter keeps only that trip type', () => {
  assert.equal(ids(applyFilters(list, f({ chip: 'adventure' }))), 'buggy');
  assert.equal(ids(applyFilters(list, f({ chip: 'balloon' }))), '');
});

test('price range is inclusive and open ended when a bound is null', () => {
  assert.equal(ids(applyFilters(list, f({ priceMin: 12900, priceMax: 19900 }))), 'eve,morn,buggy');
  assert.equal(ids(applyFilters(list, f({ priceMax: 9900 }))), 'camel');
  assert.equal(ids(applyFilters(list, f({ priceMin: 54900 }))), 'vip');
});

test('duration buckets combine as OR and drop items in no bucket', () => {
  assert.equal(ids(applyFilters(list, f({ durations: ['short'] }))), 'eve,buggy');
  assert.equal(ids(applyFilters(list, f({ durations: ['short', 'overnight'] }))), 'eve,over,buggy');
  // camel is 600 min: in no bucket, so any duration filter excludes it.
  assert.ok(!ids(applyFilters(list, f({ durations: ['half'] }))).includes('camel'));
});

test('style filter matches any offered variant kind', () => {
  assert.equal(ids(applyFilters(list, f({ styles: ['private'] }))), 'over');
  assert.equal(ids(applyFilters(list, f({ styles: ['vip', 'private'] }))), 'over,vip');
});

test('rating filter is a minimum; several thresholds use the lowest', () => {
  assert.equal(ids(applyFilters(list, f({ ratings: ['4.5'] }))), 'eve,morn,vip,camel,nosec');
  assert.equal(ids(applyFilters(list, f({ ratings: ['4.5', '4.0'] }))).includes('over'), true);
});

test('toggles all have to hold; hotel pickup needs explicit true', () => {
  assert.equal(ids(applyFilters(list, f({ toggles: ['hotelPickup'] }))), 'over,vip');
  assert.equal(ids(applyFilters(list, f({ toggles: ['hotelPickup', 'instant'] }))), 'vip');
  assert.equal(
    ids(applyFilters(list, f({ toggles: ['freeCancellation'] }))).includes('over'),
    false,
  );
});

test('groups combine as AND', () => {
  assert.equal(ids(applyFilters(list, f({ durations: ['short'], priceMax: 15000 }))), 'eve');
});

test('every sort option reorders; ties keep catalog order; input is not mutated', () => {
  const copy = [...list];
  assert.equal(ids(sortItems(list, 'recommended')), ids(list));
  assert.equal(ids(sortItems(list, 'priceAsc')).split(',')[0], 'camel');
  assert.equal(ids(sortItems(list, 'priceDesc')).split(',')[0], 'vip');
  assert.equal(ids(sortItems(list, 'rating')).split(',')[0], 'eve');
  assert.equal(ids(sortItems(list, 'duration')).split(',')[0], 'buggy');
  assert.equal(ids(sortItems(list, 'duration')).split(',').pop(), 'over');
  // Equal rating and count: "vip" (4.5, 10) before "camel" and "nosec" in original order.
  const tied = sortItems([list[3]!, list[5]!, list[6]!], 'rating').map((i) => i.slug);
  assert.deepEqual(tied, ['vip', 'camel', 'nosec']);
  assert.deepEqual(list, copy);
});

test('counts for an option ignore that group but respect the others', () => {
  const none = countOptions(list, EMPTY_FILTERS);
  assert.equal(none.chips.all, 7);
  assert.equal(none.chips.evening, 1);
  assert.equal(none.chips.adventure, 1);
  assert.equal(none.durations.short, 2);
  assert.equal(none.styles.shared, 6);
  assert.equal(none.toggles.hotelPickup, 2);

  // Choosing the short bucket does not change the duration counts, but narrows the others.
  const short = countOptions(list, f({ durations: ['short'] }));
  assert.equal(short.durations.overnight, 1);
  assert.equal(short.chips.all, 2);
  assert.equal(short.chips.morning, 0);
  assert.equal(short.styles.vip, 0);

  // Choosing a chip narrows duration counts but leaves the chip counts alone.
  const chip = countOptions(list, f({ chip: 'evening' }));
  assert.equal(chip.chips.morning, 1);
  assert.equal(chip.durations.short, 1);
  assert.equal(chip.durations.overnight, 0);
});

test('counts add up to the number shown when an option is picked', () => {
  const filters = f({ styles: ['shared'], durations: ['short'] });
  const counts = countOptions(list, filters);
  assert.equal(counts.chips.all, applyFilters(list, filters).length);
});

test('active filters list in a fixed order and can be removed one by one', () => {
  const filters = f({
    chip: 'evening',
    priceMin: 10000,
    durations: ['short', 'half'],
    styles: ['vip'],
    ratings: ['4.5'],
    toggles: ['instant'],
  });
  assert.deepEqual(
    activeFilters(filters).map((t) => `${t.group}:${t.value}`),
    [
      'chip:evening',
      'price:range',
      'duration:short',
      'duration:half',
      'style:vip',
      'rating:4.5',
      'toggle:instant',
    ],
  );
  let rest = filters;
  for (const tag of activeFilters(filters)) rest = removeFilter(rest, tag);
  assert.deepEqual(rest, EMPTY_FILTERS);
  assert.equal(activeFilters(EMPTY_FILTERS).length, 0);
});

test('toggleValue adds and removes without mutating', () => {
  const base = ['a'] as const;
  assert.deepEqual(toggleValue(base, 'b' as 'a' | 'b'), ['a', 'b']);
  assert.deepEqual(toggleValue(['a', 'b'] as ('a' | 'b')[], 'a'), ['b']);
  assert.deepEqual(base, ['a']);
});

test('most popular needs at least one review and picks the highest count', () => {
  assert.equal(mostPopularSlug(list), 'eve');
  assert.equal(mostPopularSlug([item('x', { ratingCount: 0 })]), null);
  assert.equal(mostPopularSlug([]), null);
});

test('seed helper: a real pickup zone counts, a "no pickup" note or no zones does not', () => {
  assert.equal(seedHasHotelPickup({ pickupZones: [{ en: 'Central Dubai hotels' }] }), true);
  assert.equal(
    seedHasHotelPickup({ pickupZones: [{ en: 'No hotel pickup on this session.' }] }),
    false,
  );
  assert.equal(seedHasHotelPickup({ pickupZones: [] }), false);
  assert.equal(
    seedHasHotelPickup({ pickupZones: [{ en: 'No hotel pickup' }, { en: 'Marina hotels' }] }),
    true,
  );
});

test('the Hotel pickup toggle is hidden when no item has the flag', () => {
  assert.deepEqual(availableToggles([item('a'), item('b', { hotelPickup: false })]), [
    'freeCancellation',
    'instant',
  ]);
  assert.deepEqual(availableToggles([]), ['freeCancellation', 'instant']);
  assert.deepEqual(availableToggles(list), ['freeCancellation', 'instant', 'hotelPickup']);
});
