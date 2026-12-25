import type { MailService } from '../../notifications/mail.service';

/** What the invited person receives. */
export function inviteMail(
  member: { email: string; name: string },
  link: string,
): Parameters<MailService['sendBooking']>[0] {
  return {
    to: member.email,
    name: member.name,
    reference: 'Team invitation',
    total: 'This link expires in 72 hours.',
    lines: [link],
    heading: 'Set your password',
    preview: 'You are invited to the safeAdventures team',
    footer: 'If the link has expired, use "Forgot password" on the login page.',
  };
}
