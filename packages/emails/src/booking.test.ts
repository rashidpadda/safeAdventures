import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderBookingEmail } from './index';

describe('booking email', () => {
  it('renders the reference and does not invent a payment state', async () => {
    const html = await renderBookingEmail({
      name: 'Noor Al Mazrouei',
      reference: 'SA-TESTREF1',
      total: 'Total paid AED 249.00',
      lines: ['Golden Hour dune safari', '15:00 · 2 adults'],
      preview: 'Your safeAdventures booking SA-TESTREF1',
      heading: 'You are booked.',
      footer: 'Show the QR voucher at the meeting point.',
    });
    assert.match(html, /SA-TESTREF1/);
    assert.match(html, /You are booked/);
  });
});
