import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cancellationLabel } from './cancellation-label.ts';

test('free policy uses the product hours, not a fixed 24', () => {
  assert.deepEqual(cancellationLabel({ kind: 'free_until_hours', hours: 24 }), {
    key: 'freeUntil',
    values: { hours: 24 },
    free: true,
  });
  assert.equal(cancellationLabel({ kind: 'free_until_hours', hours: 72 }).values.hours, 72);
});

test('phone wording uses the short keys', () => {
  assert.equal(
    cancellationLabel({ kind: 'free_until_hours', hours: 24 }, true).key,
    'freeUntilShort',
  );
  assert.equal(
    cancellationLabel({ kind: 'partial', hours: 48, percent: 50 }, true).key,
    'partialShort',
  );
});

test('partial refund carries hours and percent and is not "free"', () => {
  const label = cancellationLabel({ kind: 'partial', hours: 48, percent: 50 });
  assert.equal(label.key, 'partial');
  assert.deepEqual(label.values, { hours: 48, percent: 50 });
  assert.equal(label.free, false);
});

test('non refundable never says free', () => {
  const label = cancellationLabel({ kind: 'non_refundable' });
  assert.equal(label.key, 'nonRefundable');
  assert.equal(label.free, false);
});

test('a free policy without a window falls back to unknown instead of claiming free', () => {
  assert.equal(cancellationLabel({ kind: 'free_until_hours' }).key, 'unknown');
  assert.equal(cancellationLabel({ kind: 'free_until_hours', hours: 0 }).free, false);
  assert.equal(cancellationLabel({ kind: 'partial', hours: 48 }).key, 'unknown');
  assert.equal(cancellationLabel(undefined).key, 'unknown');
});

test('percent is capped at 100', () => {
  assert.equal(cancellationLabel({ kind: 'partial', hours: 24, percent: 250 }).values.percent, 100);
});
