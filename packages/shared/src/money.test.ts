import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { convertFromAedMinor, extractVatMinor, formatMoney } from './money';

describe('money', () => {
  it('formats minor units as currency text', () => {
    assert.equal(formatMoney(24900, 'AED', 'en'), 'AED 249.00');
    assert.equal(formatMoney(5, 'USD', 'en'), 'USD 0.05');
    assert.equal(formatMoney(-1190, 'AED', 'en'), '-AED 11.90');
  });

  it('trimWhole drops .00 only for whole amounts and only when asked', () => {
    assert.equal(formatMoney(12900, 'AED', 'en', { trimWhole: true }), 'AED 129');
    assert.equal(formatMoney(12950, 'AED', 'en', { trimWhole: true }), 'AED 129.50');
    assert.equal(formatMoney(5, 'USD', 'en', { trimWhole: true }), 'USD 0.05');
    assert.equal(formatMoney(0, 'AED', 'en', { trimWhole: true }), 'AED 0');
    assert.equal(formatMoney(-1100, 'AED', 'en', { trimWhole: true }), '-AED 11');
    assert.equal(formatMoney(12900, 'AED', 'en'), 'AED 129.00');
    assert.equal(formatMoney(12900, 'AED', 'en', {}), 'AED 129.00');
  });

  it('trimWhole follows the Arabic number format and keeps non-whole decimals', () => {
    const grouped = new Intl.NumberFormat('ar').format(1290);
    assert.equal(formatMoney(129000, 'AED', 'ar', { trimWhole: true }), `AED ${grouped}`);
    assert.equal(formatMoney(129050, 'AED', 'ar', { trimWhole: true }), `AED ${grouped}.50`);
    assert.equal(formatMoney(129000, 'AED', 'ar'), `AED ${grouped}.00`);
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
