import { createTransport } from 'nodemailer';
import { MailService } from './mail.service';

// The real renderer loads itself with `import()`, which Jest cannot run.
jest.mock('@safeadventures/emails', () => ({ renderBookingEmail: async () => '<p>mail</p>' }));
jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));
const sendMail = jest.fn();
jest.mocked(createTransport).mockReturnValue({ sendMail } as never);

const booking = {
  to: 'guest@example.test',
  name: 'Noor Test',
  reference: 'SA-SPEC',
  total: 'Total paid AED 1',
  lines: [],
  heading: 'You are booked.',
  preview: 'safeAdventures SA-SPEC',
};

const mailer = () => new MailService({ get: () => 'spec' } as never);

describe('MailService', () => {
  it('says the mail was sent when the server took it', async () => {
    sendMail.mockResolvedValueOnce({});

    expect(await mailer().sendBooking(booking)).toBe(true);
  });

  it('says it was not sent when the server cannot be reached, keeping it in the outbox', async () => {
    sendMail.mockRejectedValueOnce(new Error('connection refused'));

    expect(await mailer().sendBooking(booking)).toBe(false);
  });
});
