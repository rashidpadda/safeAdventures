import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hasHotelPickup } from './catalog';

describe('hasHotelPickup', () => {
  it('is true when a zone names a real pickup area', () => {
    assert.equal(hasHotelPickup([{ en: 'Central Dubai hotels' }]), true);
  });

  it('is false for a "no pickup" note or no zones at all', () => {
    assert.equal(hasHotelPickup([{ en: 'No hotel pickup on this session.' }]), false);
    assert.equal(hasHotelPickup([]), false);
  });

  it('is true when a real zone sits next to a "no" note', () => {
    assert.equal(hasHotelPickup([{ en: 'No hotel pickup' }, { en: 'Marina hotels' }]), true);
  });

  it('ignores leading spaces and case in the note', () => {
    assert.equal(hasHotelPickup([{ en: '  no pickup today' }]), false);
  });
});
