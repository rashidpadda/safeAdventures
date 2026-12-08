import { bookingReference, voucherCode } from './reference';

describe('references', () => {
  it('issues human references without ambiguous characters', () => {
    const reference = bookingReference();
    expect(reference).toMatch(/^SA-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
    expect(voucherCode()).toMatch(/^V-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{10}$/);
  });
});
