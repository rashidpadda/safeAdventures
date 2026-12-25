import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateCancellation, freeCancellationUntil } from './cancellation';

const start = new Date('2026-12-20T11:00:00.000Z');

describe('cancellation', () => {
  it('refunds in full before the free-cancellation deadline', () => {
    const now = new Date(start.getTime() - 25 * 60 * 60 * 1000);
    const decision = evaluateCancellation(
      { kind: 'free_until_hours', hours: 24 },
      start,
      now,
      24900,
    );
    assert.equal(decision.allowed, true);
    assert.equal(decision.refundMinor, 24900);
  });

  it('closes the free window inside the deadline', () => {
    const now = new Date(start.getTime() - 23 * 60 * 60 * 1000);
    const decision = evaluateCancellation(
      { kind: 'free_until_hours', hours: 24 },
      start,
      now,
      24900,
    );
    assert.equal(decision.allowed, false);
    assert.equal(decision.reason, 'WINDOW_CLOSED');
  });

  it('refunds the configured percent for a partial policy', () => {
    const now = new Date(start.getTime() - 49 * 60 * 60 * 1000);
    const decision = evaluateCancellation(
      { kind: 'partial', hours: 48, percent: 50 },
      start,
      now,
      20000,
    );
    assert.equal(decision.refundMinor, 10000);
  });

  it('refuses non-refundable and already-started bookings', () => {
    assert.equal(
      evaluateCancellation(
        { kind: 'non_refundable' },
        start,
        new Date(start.getTime() - 1000),
        1000,
      ).reason,
      'NON_REFUNDABLE',
    );
    assert.equal(
      evaluateCancellation({ kind: 'free_until_hours', hours: 24 }, start, start, 1000).reason,
      'ALREADY_STARTED',
    );
  });
});

it('free cancellation ends the policy’s hours before the trip', () => {
  const start = new Date('2027-03-10T14:30:00+04:00');

  assert.deepEqual(
    freeCancellationUntil({ kind: 'free_until_hours', hours: 24 }, start),
    new Date('2027-03-09T14:30:00+04:00'),
  );
});

it('there is no free period without hours, or on any other policy', () => {
  const start = new Date('2027-03-10T14:30:00+04:00');

  for (const policy of [
    { kind: 'free_until_hours' as const },
    { kind: 'free_until_hours' as const, hours: 0 },
    { kind: 'partial' as const, hours: 24, percent: 50 },
    { kind: 'non_refundable' as const },
  ]) {
    assert.equal(freeCancellationUntil(policy, start), null, JSON.stringify(policy));
  }
  assert.equal(
    freeCancellationUntil({ kind: 'free_until_hours', hours: 24 }, new Date('nonsense')),
    null,
  );
});
