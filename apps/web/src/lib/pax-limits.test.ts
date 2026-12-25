import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitPax, paxBounds, type PaxRules } from './pax-limits.ts';

const shared: PaxRules = { minPax: 1, maxPax: 10, allowChild: true, allowInfant: true };
const vehicle: PaxRules = { minPax: 2, maxPax: 6, allowChild: true, allowInfant: true };

test('an option with minPax 1 allows one adult as the minimum', () => {
  const b = paxBounds(shared, { adult: 1, child: 0, infant: 0 });
  assert.deepEqual(b.adult, { min: 1, max: 10 });
  assert.deepEqual(b.child, { min: 0, max: 9 });
});

test('minPax above 1 raises the minimum: the last seats cannot be removed', () => {
  const b = paxBounds(vehicle, { adult: 2, child: 0, infant: 0 });
  assert.equal(b.adult.min, 2);
  // With one adult and one child (2 seats), neither can drop below its share.
  const c = paxBounds(vehicle, { adult: 1, child: 1, infant: 0 });
  assert.equal(c.adult.min, 1);
  assert.equal(c.child.min, 1);
});

test('seats never exceed maxPax and infants take no seat', () => {
  const b = paxBounds(vehicle, { adult: 4, child: 2, infant: 3 });
  assert.equal(b.adult.max, 4);
  assert.equal(b.child.max, 2);
  assert.equal(b.infant.max, 6);
});

test('children and infants are capped at 0 when the option disallows them', () => {
  const b = paxBounds(
    { ...shared, allowChild: false, allowInfant: false },
    { adult: 2, child: 0, infant: 0 },
  );
  assert.deepEqual(b.child, { min: 0, max: 0 });
  assert.deepEqual(b.infant, { min: 0, max: 0 });
});

test('fitPax adds adults to reach minPax when switching option', () => {
  assert.deepEqual(fitPax(vehicle, { adult: 1, child: 0, infant: 0 }), {
    adult: 2,
    child: 0,
    infant: 0,
  });
  assert.deepEqual(fitPax(vehicle, { adult: 1, child: 1, infant: 0 }), {
    adult: 1,
    child: 1,
    infant: 0,
  });
});

test('fitPax trims children first when there are too many seats and drops disallowed types', () => {
  assert.deepEqual(fitPax({ ...vehicle, maxPax: 4 }, { adult: 3, child: 3, infant: 1 }), {
    adult: 3,
    child: 1,
    infant: 1,
  });
  assert.deepEqual(
    fitPax({ ...shared, allowChild: false, allowInfant: false }, { adult: 2, child: 2, infant: 2 }),
    { adult: 2, child: 0, infant: 0 },
  );
  assert.equal(fitPax(shared, { adult: 0, child: 0, infant: 0 }).adult, 1);
});
