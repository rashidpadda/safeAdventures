import { bookingMail } from './booking-mail';

const order = {
  email: 'guest@example.test',
  reference: 'SA-10001',
  status: 'confirmed',
  contact: { name: 'Noor Test' },
  items: [{ title: { en: 'Dune drive' }, date: '2027-03-02', slot: '08:00' }],
  totals: { totalMinor: 89900 },
};

describe('booking confirmation mail', () => {
  it('lists the trips, then the vouchers, with what was paid', () => {
    const mail = bookingMail(order, [{ code: 'V-1' }], 'paid');

    expect(mail).toMatchObject({
      to: 'guest@example.test',
      name: 'Noor Test',
      reference: 'SA-10001',
      lines: ['Dune drive · 2027-03-02 08:00', 'Voucher V-1'],
      heading: 'You are booked.',
      preview: 'safeAdventures SA-10001',
    });
    expect(mail.total).toMatch(/^Total paid .*899/);
  });

  it('says what is still to pay, and that confirmation is awaited', () => {
    const mail = bookingMail({ ...order, status: 'paid' }, [], 'due');

    expect(mail.total).toMatch(/^Total to pay on the day .*899.*\(cash or card\)$/);
    expect(mail.heading).toBe('Payment received. Awaiting confirmation.');
  });

  it('asks for and claims no money when there was nothing to pay', () => {
    const free = { ...order, status: 'paid', totals: { totalMinor: 0 } };

    const mail = bookingMail(free, [], 'paid');

    expect([mail.total, mail.heading]).toEqual([
      'Nothing to pay',
      'Booking received. Awaiting confirmation.',
    ]);
  });
});
