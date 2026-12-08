import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { convertFromAedMinor, extractVatMinor, formatMoney } from './money';

describe('money', () => {
  it('formats minor units as currency text', () => {
    assert.equal(formatMoney(24900, 'AED', 'en'), 'AED 249.00');
    assert.equal(formatMoney(5, 'USD', 'en'), 'USD 0.05');
    assert.equal(formatMoney(-1190, 'AED', 'en'), '-AED 11.90');
  });

  it('keeps AED amounts unchanged and rounds converted display amounts', () => {
    assert.equal(convertFromAedMinor(10000, 'AED'), 10000);
    assert.equal(convertFromAedMinor(10000, 'USD'), 2723);
  });

  it('extracts 5% VAT from an inclusive total', () => {
    assert.equal(extractVatMinor(10500), 500);
    assert.equal(extractVatMinor(0), 0);
    const tax = extractVatMinor(25000);
    assert.equal(tax + Math.round((25000 * 10000) / 10500), 25000);
  });
});
