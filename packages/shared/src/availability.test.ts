import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { inventoryUnits, remainingSeats, slotStart, type SlotState } from './availability';

function slot(overrides: Partial<SlotState> = {}): SlotState {
  return {
    capacity: 10,
    booked: 0,
    activeHolds: 0,
    blocked: false,
    cutoffMinutes: 180,
    start: new Date('2026-12-08T11:00:00.000Z'),
    ...overrides,
  };
}

describe('availability', () => {
  it('holds one vehicle for private bookings and one seat per paying guest when shared', () => {
    assert.equal(inventoryUnits('private', { adult: 4, child: 0 }), 1);
    assert.equal(inventoryUnits('vip', { adult: 2, child: 1 }), 1);
    assert.equal(inventoryUnits('shared', { adult: 2, child: 1 }), 3);
  });

  it('parses a Dubai slot into UTC', () => {
    const start = slotStart('2026-12-08', '15:00');
    assert.equal(start?.toISOString(), '2026-12-08T11:00:00.000Z');
  });

  it('blocks a blackout before it checks the cutoff', () => {
    const result = remainingSeats(slot({ blocked: true }), new Date('2026-12-01T00:00:00.000Z'), 1);
    assert.equal(result.reason, 'BLOCKED');
  });

  it('closes sales inside the cutoff window', () => {
    const start = new Date('2026-12-08T11:00:00.000Z');
    const tooLate = new Date(start.getTime() - 2 * 60 * 60 * 1000);
    const stillOpen = new Date(start.getTime() - 4 * 60 * 60 * 1000);
    assert.equal(remainingSeats(slot({ start }), tooLate, 1).reason, 'CUTOFF');
    assert.equal(remainingSeats(slot({ start }), stillOpen, 1).bookable, true);
  });

  it('treats active holds as occupied seats', () => {
    const soldOut = remainingSeats(
      slot({ booked: 8, activeHolds: 2 }),
      new Date('2026-12-01T00:00:00.000Z'),
      1,
    );
    assert.equal(soldOut.reason, 'SOLD_OUT');
    const short = remainingSeats(
      slot({ booked: 8, activeHolds: 1 }),
      new Date('2026-12-01T00:00:00.000Z'),
      2,
    );
    assert.equal(short.reason, 'INSUFFICIENT');
    assert.equal(short.remaining, 1);
  });

  it('ignores expired holds because the caller passes only active holds', () => {
    const result = remainingSeats(
      slot({ capacity: 4, booked: 1, activeHolds: 0 }),
      new Date('2026-12-01T00:00:00.000Z'),
      2,
    );
    assert.equal(result.bookable, true);
    assert.equal(result.remaining, 3);
  });
});

describe('seats kept for partners', () => {
  it('are not for sale online', () => {
    const result = remainingSeats(
      slot({ booked: 4, activeHolds: 2, partnerHold: 3 }),
      new Date('2026-12-01T00:00:00.000Z'),
      2,
    );

    assert.deepEqual(result, { remaining: 1, bookable: false, reason: 'INSUFFICIENT' });
  });
});
